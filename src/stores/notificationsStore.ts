import { notificationsService, type Notification } from '@/services/notificationsService'
import { setAppBadge } from '@/services/pushService'
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

const POLL_INTERVAL_MS = 25_000

export const useNotificationsStore = defineStore('notificationsStore', () => {
  const unreadCount = ref(0)
  const notifications = ref<Notification[]>([])
  const isLoadingList = ref(false)
  let pollTimer: ReturnType<typeof setInterval> | null = null

  // Distinct de `unreadCount`/`notif.read` : le badge de la cloche doit disparaître dès l'ouverture
  // du menu, même sans avoir cliqué sur une notif précise (celles-ci gardent leur propre indicateur
  // "non lu" tant qu'on ne les ouvre pas individuellement). Repasse à `false` dès qu'une vraie
  // nouvelle notif arrive (hausse de `unreadCount`, détectée via le watch ci-dessous) — une simple
  // baisse (lecture individuelle/"tout marquer comme lu") ne doit pas rétablir le badge.
  const badgeSeen = ref(false)
  watch(unreadCount, (newValue, oldValue) => {
    if (newValue > oldValue) badgeSeen.value = false
  })
  // Pastille sur l'icône de l'app installée : le nombre de non lues.
  watch(unreadCount, (count) => setAppBadge(count))

  // Notification touchée sur le téléphone qui demande une réponse (demande de suivi, invitation) :
  // la liste s'ouvre (NotificationBell.vue sur PC, AppNavMobile.vue sur mobile).
  const openListRequest = ref(0)
  const requestOpenList = (): void => {
    openListRequest.value++
  }

  const dismissBadge = (): void => {
    badgeSeen.value = true
  }

  const refreshUnreadCount = async (): Promise<void> => {
    try {
      unreadCount.value = await notificationsService.unreadCount()
    } catch {
      // Échec silencieux — un polling raté n'a pas besoin d'alerter l'utilisateur, le suivant réessaiera.
    }
  }

  const fetchList = async (): Promise<void> => {
    isLoadingList.value = true
    try {
      notifications.value = await notificationsService.list()
    } catch {
      // idem : liste chargée à l'ouverture du dropdown, une erreur transitoire n'a pas besoin de toast.
    } finally {
      isLoadingList.value = false
    }
  }

  const markRead = async (id: number): Promise<void> => {
    const notif = notifications.value.find((n) => n.id === id)
    if (!notif || notif.read) return
    notif.read = true
    unreadCount.value = Math.max(0, unreadCount.value - 1)
    try {
      await notificationsService.markRead(id)
    } catch {
      // best-effort — état local déjà mis à jour, prochain fetchList corrigera si besoin
    }
  }

  const markAllRead = async (): Promise<void> => {
    notifications.value.forEach((n) => { n.read = true })
    unreadCount.value = 0
    try {
      await notificationsService.markAllRead()
    } catch {
      // idem
    }
  }

  // Contrairement à markRead/markAllRead (best-effort, échec silencieux) : la suppression est une
  // action volontaire et visible, l'appelant (bouton poubelle) doit savoir si elle a échoué pour
  // pouvoir afficher une erreur — d'où la propagation de l'exception ici plutôt qu'un try/catch.
  const deleteNotification = async (id: number): Promise<void> => {
    await notificationsService.remove(id)
    const notif = notifications.value.find((n) => n.id === id)
    if (notif && !notif.read) {
      unreadCount.value = Math.max(0, unreadCount.value - 1)
    }
    notifications.value = notifications.value.filter((n) => n.id !== id)
  }

  // Même logique que deleteNotification : erreur propagée à l'appelant pour qu'il l'affiche.
  const deleteAllNotifications = async (): Promise<void> => {
    await notificationsService.removeAll()
    notifications.value = []
    unreadCount.value = 0
  }

  const startPolling = (): void => {
    if (pollTimer) return
    refreshUnreadCount()
    pollTimer = setInterval(refreshUnreadCount, POLL_INTERVAL_MS)
  }

  const stopPolling = (): void => {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  return {
    unreadCount,
    notifications,
    isLoadingList,
    badgeSeen,
    dismissBadge,
    openListRequest,
    requestOpenList,
    refreshUnreadCount,
    fetchList,
    markRead,
    markAllRead,
    deleteNotification,
    deleteAllNotifications,
    startPolling,
    stopPolling
  }
})
