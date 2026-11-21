import useToast from '@/composables/utils/useToast'
import { isPushSupported, pushPermission, pushService } from '@/services/pushService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { computed, ref } from 'vue'

// Invitation à activer les notifications sur le téléphone. Un navigateur interdit à un site de s'y
// abonner sans un toucher de l'utilisateur et son accord : à défaut d'être activées d'office, elles
// sont proposées une fois dans une fenêtre à l'ouverture de l'app (PushInvite.vue), puis par un
// bandeau sur l'accueil tant qu'elles ne sont pas activées (PushInviteBanner.vue, masquable 7 jours).
//
// Jamais proposées quand l'autorisation a déjà été donnée ou refusée dans le navigateur (désactivées
// volontairement dans Paramètres, ou bloquées), ni sur iPhone hors de l'app installée (rien de
// possible : InstallAppBanner.vue propose d'abord l'installation).

const DIALOG_SHOWN_KEY = 'photomap.pushInvite.dialogShown'
const BANNER_DISMISSED_KEY = 'photomap.pushInvite.bannerDismissedAt'
const BANNER_DISMISS_MS = 7 * 24 * 60 * 60 * 1000
const DIALOG_DELAY_MS = 4000

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // stockage indisponible (navigation privée) : l'invitation pourra revenir à la prochaine visite
  }
}

// État commun à la fenêtre et au bandeau.
const publicKey = ref<string | null>(null)
const permission = ref<NotificationPermission>('denied')
const checked = ref(false)
const dialogShown = ref(read(DIALOG_SHOWN_KEY) === '1')
const bannerDismissedAt = ref(Number(read(BANNER_DISMISSED_KEY)) || 0)
const enabling = ref(false)
let checking: Promise<void> | null = null

const canInvite = computed(() => checked.value && permission.value === 'default' && !!publicKey.value)

export function usePushInvite() {
  const toast = useToast()

  // Clé du serveur lue une fois par session, autorisation relue à chaque appel (elle a pu être
  // donnée depuis Paramètres entre-temps). Aucun appel au serveur si rien n'est possible.
  const check = (): Promise<void> => {
    if (isPushSupported()) permission.value = pushPermission()
    checking ??= (async () => {
      if (!isPushSupported()) return
      permission.value = pushPermission()
      if (permission.value !== 'default') return
      try {
        publicKey.value = (await pushService.config()).publicKey
      } catch {
        // serveur injoignable : pas d'invitation cette fois-ci
      }
    })().finally(() => (checked.value = true))
    return checking
  }

  const markDialogShown = () => {
    dialogShown.value = true
    write(DIALOG_SHOWN_KEY, '1')
  }

  const dismissBanner = () => {
    bannerDismissedAt.value = Date.now()
    write(BANNER_DISMISSED_KEY, String(bannerDismissedAt.value))
  }

  const showBanner = computed(
    () => canInvite.value && dialogShown.value && Date.now() - bannerDismissedAt.value > BANNER_DISMISS_MS
  )

  // À appeler depuis un toucher (sinon le navigateur refuse la demande d'autorisation).
  const enable = async (): Promise<boolean> => {
    if (!publicKey.value) return false
    enabling.value = true
    try {
      permission.value = await pushService.enableOnThisDevice(publicKey.value)
      if (permission.value === 'granted') {
        toast.displaySuccess({ message: 'Notifications activées sur cet appareil.', hideCloseButton: true })
        return true
      }
      if (permission.value === 'denied') {
        toast.displayInfo({ message: 'Notifications refusées. Vous pourrez les activer plus tard dans Paramètres › Notifications.' })
      }
      return false
    } catch {
      toast.displayError({ message: 'Impossible d’activer les notifications sur cet appareil, réessayez.' })
      return false
    } finally {
      enabling.value = false
    }
  }

  // Fenêtre proposée une seule fois par appareil, un peu après l'ouverture de l'app connectée (le
  // temps que la page s'affiche), et jamais par-dessus une autre fenêtre déjà ouverte.
  const offerDialogOnce = () => {
    if (dialogShown.value || !isPushSupported() || pushPermission() !== 'default') return
    setTimeout(async () => {
      await check()
      const modalStore = useModalStore()
      if (!useAuthStore().isAuthenticated || !canInvite.value || dialogShown.value || modalStore.state.isOpen) return
      markDialogShown()
      // Import à la demande : la fenêtre utilise elle-même ce composable.
      const { default: ModalPushInvite } = await import('@/components/app/ModalPushInvite.vue')
      modalStore.open({ component: ModalPushInvite })
    }, DIALOG_DELAY_MS)
  }

  return { canInvite, dialogShown, showBanner, enabling, check, enable, offerDialogOnce, dismissBanner }
}
