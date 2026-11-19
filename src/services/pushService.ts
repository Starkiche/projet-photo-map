import axios from 'axios'

// Notifications sur le téléphone (Web Push) : service worker (public/sw.js), abonnement de cet
// appareil et réglages par catégorie (backend/src/routes/push.ts). Réglages dans Paramètres ›
// Notifications (SettingsNotifications.vue).
//
// - Android (Chrome, Edge, Samsung Internet) et ordinateur : dans le navigateur, app installée ou non.
// - iPhone / iPad (iOS 16.4 et plus) : seulement depuis l'app ajoutée à l'écran d'accueil.

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export type PushCategory = 'follows' | 'likes' | 'comments' | 'followed_content' | 'shared' | 'challenge' | 'account' | 'admin'
export type PushPrefs = Record<PushCategory, boolean>

// Cet appareil a été abonné volontairement (Paramètres) : réabonné sans rien demander si son
// abonnement expire (le navigateur peut le renouveler) ou si les clés du serveur changent.
const DEVICE_ENABLED_KEY = 'pushEnabledOnDevice'

const storage = {
  get: () => {
    try {
      return localStorage.getItem(DEVICE_ENABLED_KEY) === '1'
    } catch {
      return false
    }
  },
  set: (enabled: boolean) => {
    try {
      if (enabled) localStorage.setItem(DEVICE_ENABLED_KEY, '1')
      else localStorage.removeItem(DEVICE_ENABLED_KEY)
    } catch {
      // stockage indisponible (navigation privée) : seul le réabonnement automatique est perdu
    }
  }
}

export const isPushSupported = (): boolean =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export const pushPermission = (): NotificationPermission => (isPushSupported() ? Notification.permission : 'denied')

let registration: Promise<ServiceWorkerRegistration | null> | null = null

const getRegistration = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!isPushSupported()) return null
  if (!registration) registration = navigator.serviceWorker.register('/sw.js').catch(() => null)
  const reg = await registration
  return reg ? navigator.serviceWorker.ready : null
}

const toUint8Array = (base64Url: string): Uint8Array<ArrayBuffer> => {
  const base64 = (base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array) => {
  if (!a || a.byteLength !== b.length) return false
  const view = new Uint8Array(a)
  return view.every((byte, i) => byte === b[i])
}

const api = {
  async config(): Promise<{ publicKey: string | null; prefs: PushPrefs }> {
    const { data } = await axios.get(`${API_URL}/push/config`)
    return data
  },
  async save(subscription: PushSubscription): Promise<void> {
    await axios.post(`${API_URL}/push/subscriptions`, subscription.toJSON())
  },
  async remove(endpoint: string): Promise<void> {
    await axios.delete(`${API_URL}/push/subscriptions`, { data: { endpoint } })
  }
}

// Abonnement de cet appareil avec la clé du serveur (refait si la clé a changé).
const subscribe = async (publicKey: string): Promise<PushSubscription | null> => {
  const reg = await getRegistration()
  if (!reg) return null
  const key = toUint8Array(publicKey)
  let subscription = await reg.pushManager.getSubscription()
  if (subscription && !sameKey(subscription.options.applicationServerKey, key)) {
    await subscription.unsubscribe().catch(() => undefined)
    subscription = null
  }
  subscription ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await api.save(subscription)
  return subscription
}

export const pushService = {
  config: api.config,

  async updatePrefs(prefs: Partial<PushPrefs>): Promise<PushPrefs> {
    const { data } = await axios.put<{ prefs: PushPrefs }>(`${API_URL}/push/prefs`, { prefs })
    return data.prefs
  },

  // Nombre d'appareils qui ont reçu la notification de test.
  async sendTest(): Promise<number> {
    const { data } = await axios.post<{ sent: number }>(`${API_URL}/push/test`)
    return data.sent
  },

  // Cet appareil reçoit-il les notifications ?
  async isEnabledOnThisDevice(): Promise<boolean> {
    if (pushPermission() !== 'granted') return false
    const reg = await getRegistration()
    return !!(reg && (await reg.pushManager.getSubscription()))
  },

  // Activation (au toucher d'un bouton : les navigateurs refusent la demande d'autorisation sinon).
  async enableOnThisDevice(publicKey: string): Promise<NotificationPermission> {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return permission
    await subscribe(publicKey)
    storage.set(true)
    return permission
  },

  async disableOnThisDevice(): Promise<void> {
    storage.set(false)
    const reg = await getRegistration()
    const subscription = reg ? await reg.pushManager.getSubscription() : null
    if (!subscription) return
    await api.remove(subscription.endpoint).catch(() => undefined)
    await subscription.unsubscribe().catch(() => undefined)
  },

  // À l'ouverture de l'app, connecté : remet l'abonnement de cet appareil à jour côté serveur
  // (abonnement renouvelé par le navigateur, clés changées, compte changé).
  async syncThisDevice(): Promise<void> {
    if (!storage.get() || pushPermission() !== 'granted') return
    try {
      const { publicKey } = await api.config()
      if (publicKey) await subscribe(publicKey)
    } catch {
      // sans gravité : réessayé à la prochaine ouverture
    }
  }
}

// Pastille sur l'icône de l'app installée (notifications non lues), là où le système le permet.
export const setAppBadge = (count: number): void => {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  if (count > 0) nav.setAppBadge?.(count).catch(() => undefined)
  else nav.clearAppBadge?.().catch(() => undefined)
}

// Enregistre le service worker et écoute ses messages : notification reçue (la cloche se met à
// jour), notification touchée alors que l'app était ouverte (changement de page sans rechargement).
export const installPush = (handlers: { onNotificationsChanged: () => void; onOpenUrl: (path: string) => void }): void => {
  if (!isPushSupported()) return
  void getRegistration()
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: string; url?: string } | null
    if (data?.type === 'notifications-changed') handlers.onNotificationsChanged()
    if (data?.type === 'open-url' && data.url) {
      const url = new URL(data.url, window.location.origin)
      if (url.origin === window.location.origin) handlers.onOpenUrl(url.pathname + url.search + url.hash)
    }
  })
}
