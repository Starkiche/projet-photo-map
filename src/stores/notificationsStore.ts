import { notificationsService, type Notification, type NotificationFilter } from '@/services/notificationsService'
import { setAppBadge } from '@/services/pushService'
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

const POLL_INTERVAL_MS = 25_000
const PAGE_SIZE = 30

export const useNotificationsStore = defineStore('notificationsStore', () => {
  const unreadCount = ref(0)
  const notifications = ref<Notification[]>([])
  const isLoadingList = ref(false)
  const isLoadingMore = ref(false)
  // Une page pleine laisse supposer qu'il en reste : bouton « Voir plus ».
  const hasMore = ref(false)
  // Bouton choisi en haut de la liste (Toutes, Social, Partages, Défi), remis à « Toutes » à chaque ouverture.
  const filter = ref<NotificationFilter>('all')
  let pollTimer: ReturnType<typeof setInterval> | null = null
  // Réponse d'un chargement remplacé par un autre (filtre changé entre-temps) : ignorée.
  let listRequestId = 0

  // Distinct de `unreadCount`/`notif.read` : le badge de la cloche disparaît dès l'ouverture de la
  // liste ; les notifications, elles, restent marquées "non lues" (point) jusqu'à sa fermeture
  // (closeList). Repasse à `false` dès qu'une vraie nouvelle notif arrive (hausse de `unreadCount`,
  // détectée via le watch ci-dessous) — une simple baisse ne doit pas rétablir le badge.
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

  // Première page du filtre en cours.
  const fetchList = async (): Promise<void> => {
    const requestId = ++listRequestId
    isLoadingList.value = true
    try {
      const page = await notificationsService.list({ limit: PAGE_SIZE, filter: filter.value })
      if (requestId !== listRequestId) return
      notifications.value = page
      hasMore.value = page.length === PAGE_SIZE
    } catch {
      // idem : liste chargée à l'ouverture, une erreur transitoire n'a pas besoin de toast.
    } finally {
      if (requestId === listRequestId) isLoadingList.value = false
    }
  }

  const loadMore = async (): Promise<void> => {
    const last = notifications.value[notifications.value.length - 1]
    if (!last || isLoadingMore.value || !hasMore.value) return
    const requestId = listRequestId
    isLoadingMore.value = true
    try {
      const page = await notificationsService.list({ limit: PAGE_SIZE, filter: filter.value, before: last.id })
      if (requestId !== listRequestId) return
      const known = new Set(notifications.value.map((n) => n.id))
      notifications.value = [...notifications.value, ...page.filter((n) => !known.has(n.id))]
      hasMore.value = page.length === PAGE_SIZE
    } catch {
      // Le bouton reste là : on peut réessayer.
    } finally {
      isLoadingMore.value = false
    }
  }

  const setFilter = (value: NotificationFilter): void => {
    if (filter.value === value) return
    filter.value = value
    notifications.value = []
    hasMore.value = false
    void fetchList()
  }

  // Ouverture de la liste (menu sur PC, écran sur mobile) : filtre « Toutes », badge masqué.
  const openList = (): void => {
    if (filter.value !== 'all') {
      filter.value = 'all'
      notifications.value = []
    }
    dismissBadge()
    void fetchList()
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
    notifications.value.forEach((n) => {
      n.read = true
    })
    unreadCount.value = 0
    try {
      await notificationsService.markAllRead()
    } catch {
      // idem
    }
  }

  // Fermeture de la liste : tout ce qu'on vient de voir passe en lu (plus de bouton « Tout lire »).
  // Pendant la visite, les non lues gardent leur point, même en changeant de filtre.
  const closeList = (): void => {
    if (unreadCount.value > 0 || notifications.value.some((n) => !n.read)) void markAllRead()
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

  return {
    unreadCount,
    notifications,
    isLoadingList,
    isLoadingMore,
    hasMore,
    filter,
    badgeSeen,
    dismissBadge,
    openListRequest,
    requestOpenList,
    refreshUnreadCount,
    fetchList,
    loadMore,
    setFilter,
    openList,
    closeList,
    markRead,
    markAllRead,
    deleteNotification,
    startPolling,
    stopPolling
  }
})
