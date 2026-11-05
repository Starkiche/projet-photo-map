<template>
  <!-- Notifications (PC) : même design que le panneau mobile (AppNavMobile.vue) — en-tête primary
       (titre, compteur, Tout lire / Tout supprimer), liste, état vide — en menu déroulant. -->
  <v-menu v-model="isOpen" location="bottom end" :close-on-content-click="false" offset="8" @update:model-value="onMenuToggle">
    <template #activator="{ props: menuProps }">
      <v-btn v-bind="menuProps" icon variant="text" class="notification-bell-btn" aria-label="Notifications">
        <v-badge :model-value="badgeVisible" :content="badgeContent" color="error" overlap>
          <v-icon :icon="mdiBellOutline" />
        </v-badge>
      </v-btn>
    </template>

    <v-card width="420" max-width="90vw" class="notif-panel">
      <!-- Textes en blanc fixe (pas BaseTypography, dont la couleur "white" suit le thème). -->
      <div class="notif-panel__header">
        <button type="button" class="notif-panel__close" aria-label="Fermer" @click="isOpen = false">
          <v-icon :icon="mdiClose" size="20" />
        </button>
        <div class="notif-panel__title">Notifications</div>
        <div class="notif-panel__subtitle">{{ subtitle }}</div>

        <!-- "Tout supprimer" en deux clics (le 1er arme, le 2nd confirme dans les 3 s). -->
        <div class="notif-panel__actions">
          <button type="button" class="notif-panel__action" :disabled="store.unreadCount === 0" @click="store.markAllRead()">
            <v-icon :icon="mdiCheckAll" size="16" />
            Tout lire
          </button>
          <button
            type="button"
            class="notif-panel__action"
            :class="{ 'notif-panel__action--danger': deleteAllArmed }"
            :disabled="!store.notifications.length || isDeletingAll"
            @click="onDeleteAll()"
          >
            <v-progress-circular v-if="isDeletingAll" indeterminate size="14" width="2" />
            <v-icon v-else :icon="mdiDeleteOutline" size="16" />
            {{ deleteAllArmed ? 'Confirmer ?' : 'Tout supprimer' }}
          </button>
        </div>
      </div>

      <div class="notif-panel__list">
        <template v-if="store.isLoadingList && !store.notifications.length">
          <v-skeleton-loader v-for="n in 3" :key="n" type="list-item-avatar-two-line" />
        </template>
        <div v-else-if="!store.notifications.length" class="notif-panel__empty">
          <div class="notif-panel__empty-icon">
            <v-icon :icon="mdiBellCheckOutline" size="32" color="primary" />
          </div>
          <div class="pm-text-lg font-weight-bold">Vous êtes à jour</div>
          <div class="pm-text-xs text-medium-emphasis">Vos nouvelles notifications apparaîtront ici.</div>
        </div>
        <template v-else>
          <NotificationRow v-for="notif in store.notifications" :key="notif.id" :notif="notif" @close="isOpen = false" />
        </template>
      </div>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import NotificationRow from '@/components/app/NotificationRow.vue'
import useToast from '@/composables/utils/useToast'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { mdiBellCheckOutline, mdiBellOutline, mdiCheckAll, mdiClose, mdiDeleteOutline } from '@mdi/js'
import { computed, ref } from 'vue'

const store = useNotificationsStore()
const toast = useToast()
const isOpen = ref(false)

const badgeContent = computed(() => (store.unreadCount > 99 ? '99+' : String(store.unreadCount)))
const badgeVisible = computed(() => store.unreadCount > 0 && !store.badgeSeen)

const subtitle = computed(() => {
  const count = store.unreadCount
  if (count === 0) return 'Tout est lu'
  return count === 1 ? '1 non lue' : `${count > 99 ? '99+' : count} non lues`
})

const onMenuToggle = (open: boolean) => {
  if (open) {
    store.fetchList()
    store.dismissBadge()
  }
}

const deleteAllArmed = ref(false)
const isDeletingAll = ref(false)
let deleteAllTimer: ReturnType<typeof setTimeout> | null = null

const onDeleteAll = async () => {
  if (!deleteAllArmed.value) {
    deleteAllArmed.value = true
    deleteAllTimer = setTimeout(() => (deleteAllArmed.value = false), 3000)
    return
  }
  if (deleteAllTimer) clearTimeout(deleteAllTimer)
  deleteAllArmed.value = false
  isDeletingAll.value = true
  try {
    await store.deleteAllNotifications()
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur : ${errorMessage}` })
  } finally {
    isDeletingAll.value = false
  }
}
</script>

<style scoped>
.notification-bell-btn {
  color: rgb(var(--v-theme-black500));
}

.notif-panel {
  overflow: hidden;
  border-radius: var(--pm-radius-xl) !important;
  box-shadow: var(--pm-shadow-lg) !important;
}

.notif-panel__header {
  position: relative;
  padding: 16px 16px 14px;
  text-align: center;
  color: rgb(var(--v-theme-pmWhite));
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)) 0%, rgba(var(--v-theme-primary), var(--pm-alpha-75)) 100%);
}

.notif-panel__close,
.notif-panel__action {
  border: none;
  outline: none;
  cursor: pointer;
  transition:
    background 0.15s ease,
    opacity 0.15s ease;
}

.notif-panel__close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

.notif-panel__close:hover {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-25));
}

.notif-panel__title {
  font-size: var(--pm-text-xl);
  font-weight: 700;
  line-height: 1.3;
}

.notif-panel__subtitle {
  font-size: var(--pm-text-sm);
  opacity: var(--pm-alpha-75);
}

.notif-panel__actions {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
}

.notif-panel__action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  white-space: nowrap;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

.notif-panel__action:hover:not(:disabled) {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
}

.notif-panel__action:disabled {
  opacity: var(--pm-alpha-50);
  cursor: default;
}

/* 1er clic sur "Tout supprimer" : rouge plein en attendant la confirmation. */
.notif-panel__action--danger,
.notif-panel__action--danger:hover:not(:disabled) {
  background: rgb(var(--v-theme-error));
}

.notif-panel__list {
  max-height: min(60vh, 560px);
  overflow-y: auto;
}

.notif-panel__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 32px 24px 40px;
  text-align: center;
}

.notif-panel__empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin-bottom: 8px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}
</style>
