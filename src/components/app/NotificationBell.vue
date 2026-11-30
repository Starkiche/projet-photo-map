<template>
  <!-- Notifications (PC) : menu déroulant, même contenu que l'écran du mobile (NotificationsPanel.vue). -->
  <v-menu v-model="isOpen" location="bottom end" :close-on-content-click="false" offset="8">
    <template #activator="{ props: menuProps }">
      <v-btn v-bind="menuProps" icon variant="text" class="notification-bell-btn" aria-label="Notifications">
        <v-badge :model-value="badgeVisible" :content="badgeContent" color="error" overlap>
          <v-icon :icon="mdiBellOutline" />
        </v-badge>
      </v-btn>
    </template>

    <v-card width="420" max-width="90vw" class="notif-menu">
      <NotificationsPanel mode="menu" @close="isOpen = false" />
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import NotificationsPanel from '@/components/app/NotificationsPanel.vue'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { mdiBellOutline } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const store = useNotificationsStore()
const isOpen = ref(false)

const badgeContent = computed(() => (store.unreadCount > 99 ? '99+' : String(store.unreadCount)))
const badgeVisible = computed(() => store.unreadCount > 0 && !store.badgeSeen)

// Ouverture : filtre « Toutes » et badge masqué ; fermeture : tout passe en lu.
watch(isOpen, (open) => (open ? store.openList() : store.closeList()))

watch(
  () => store.openListRequest,
  () => (isOpen.value = true)
)
</script>

<style scoped>
.notification-bell-btn {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.notif-menu {
  overflow: hidden;
  border-radius: var(--pm-radius-xl) !important;
  box-shadow: var(--pm-shadow-lg) !important;
}
</style>
