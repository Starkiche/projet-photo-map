<template>
  <!-- Notification touchée sur le téléphone (public/sw.js) : /notification/<id> mène aussitôt à sa
       page, comme un clic dans la cloche. L'écran de chargement reste affiché d'ici là. -->
  <div />
</template>

<script setup lang="ts">
import { navigateToNotification } from '@/composables/notifications/notificationNavigation'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { notificationsService } from '@/services/notificationsService'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'

// Réponse attendue dans la liste elle-même (boutons Accepter / Refuser) : la liste s'ouvre.
const ANSWERED_IN_LIST = ['follow_request', 'album_invite']

const route = useRoute()
const store = useNotificationsStore()

const openList = async () => {
  await router.replace({ name: RouteName.ROOT })
  store.requestOpenList()
}

onMounted(async () => {
  const id = Number(route.params.id)
  try {
    const notif = (await notificationsService.list({ limit: 100 })).find((n) => n.id === id)
    // Supprimée entre-temps : la liste, pour voir les autres.
    if (!notif) return await openList()
    if (!notif.read && !ANSWERED_IN_LIST.includes(notif.type)) {
      await notificationsService.markRead(id).catch(() => undefined)
      void store.refreshUnreadCount()
    }
    if (ANSWERED_IN_LIST.includes(notif.type) || !(await navigateToNotification(notif, { replace: true }))) await openList()
  } catch {
    await openList()
  }
})
</script>
