// Service worker de PhotoMap : uniquement pour les notifications sur le téléphone (Web Push, cf.
// backend/src/lib/push.ts et src/services/pushService.ts). Aucune mise en cache : le site se charge
// toujours depuis le réseau, comme sans service worker.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'PhotoMap'
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, {
        body: data.body || '',
        icon: '/icons/icon-192-v2.png',
        // Petite icône de la barre d'état (Android) : silhouette blanche sur fond transparent.
        badge: '/icons/badge-96-v2.png',
        tag: data.tag,
        data: { url: data.url || '/' }
      })
      // Pastille sur l'icône de l'app (non lues), là où le système le permet.
      if (typeof data.unread === 'number' && self.navigator.setAppBadge) {
        await self.navigator.setAppBadge(data.unread).catch(() => undefined)
      }
      // App ouverte : la cloche se met à jour tout de suite, sans attendre son prochain passage.
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      windows.forEach((client) => client.postMessage({ type: 'notifications-changed' }))
    })()
  )
})

// Toucher la notification : ouvre la page concernée, dans l'app déjà ouverte si possible.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = windows.find((w) => new URL(w.url).origin === self.location.origin)
      if (client) {
        // L'app change de page elle-même, sans recharger (src/services/pushService.ts).
        await client.focus()
        client.postMessage({ type: 'open-url', url })
        return
      }
      await self.clients.openWindow(url)
    })()
  )
})
