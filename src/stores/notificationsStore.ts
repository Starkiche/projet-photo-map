import { notificationsService, type Notification } from '@/services/notificationsService'
import { defineStore } from 'pinia'
import { ref } from 'vue'

const POLL_INTERVAL_MS = 25_000

export const useNotificationsStore = defineStore('notificationsStore', () => {
  const unreadCount = ref(0)
  const notifications = ref<Notification[]>([])
  const isLoadingList = ref(false)
  let pollTimer: ReturnType<typeof setInterval> | null = null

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

  return { unreadCount, notifications, isLoadingList, fetchList, markRead, markAllRead, deleteNotification, startPolling, stopPolling }
})
