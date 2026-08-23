<template>
  <v-menu v-model="isOpen" location="bottom end" :close-on-content-click="false" @update:model-value="onMenuToggle">
    <template #activator="{ props: menuProps }">
      <v-btn v-bind="menuProps" icon variant="text" class="notification-bell-btn">
        <v-badge :model-value="badgeVisible" :content="badgeContent" color="error" overlap>
          <v-icon :icon="mdiBellOutline" />
        </v-badge>
      </v-btn>
    </template>

    <v-card width="420" max-width="90vw" rounded="lg" class="notification-panel">
      <div class="d-flex align-center justify-space-between ga-2 pa-4 pb-2" style="flex-wrap: nowrap">
        <BaseTypography text="Notifications" :variant="ITypographyVariant.h3" class="font-weight-bold text-no-wrap" />
        <BaseTypography
          v-if="store.unreadCount > 0"
          text="Tout marquer comme lu"
          :variant="ITypographyVariant.caption"
          class="text-primary font-weight-semiBold cursor-pointer text-no-wrap flex-shrink-0"
          @click="store.markAllRead()"
        />
      </div>
      <v-divider />

      <div style="max-height: 60vh; overflow-y: auto">
        <div v-if="store.isLoadingList" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="24" />
        </div>
        <div v-else-if="!store.notifications.length" class="py-6 text-center">
          <v-icon :icon="mdiBellOutline" size="32" color="grey" class="mb-2" />
          <BaseTypography text="Aucune notification pour le moment." :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
        </div>
        <NotificationRow
          v-for="notif in store.notifications"
          :key="notif.id"
          :notif="notif"
          @close="isOpen = false"
        />
      </div>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import NotificationRow from '@/components/app/NotificationRow.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { mdiBellOutline } from '@mdi/js'
import { computed, ref } from 'vue'

const store = useNotificationsStore()
const isOpen = ref(false)

const badgeContent = computed(() => (store.unreadCount > 99 ? '99+' : String(store.unreadCount)))
const badgeVisible = computed(() => store.unreadCount > 0 && !store.badgeSeen)

const onMenuToggle = (open: boolean) => {
  if (open) {
    store.fetchList()
    store.dismissBadge()
  }
}
</script>

<style scoped>
.notification-bell-btn {
  color: rgb(var(--v-theme-black500));
}

.notification-panel {
  overflow: hidden;
}
</style>
