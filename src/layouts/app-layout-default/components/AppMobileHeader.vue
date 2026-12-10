<template>
  <!-- Mobile, connecté : bannière en haut de chaque page (logo + nom à gauche, cloche à droite), dans
       #main : elle part avec le défilement (pas collée). Absente du jeu du défi et des Paramètres. Hauteur
       exposée en `--mobile-header-h` (AppLayoutDefault.vue) pour les pages carte / globe plein cadre. -->
  <header class="app-mobile-header">
    <AppLogo :height="26" />
    <!-- Pastille sur le coin haut droit de la cloche (24 px au centre du bouton de 44 px), pas à
         l'extérieur du bouton : sinon elle s'éloigne de l'icône et sort de l'écran à droite. -->
    <v-badge :model-value="badgeVisible" :content="badgeContent" color="error" floating offset-x="14" offset-y="14">
      <PmIconBtn
        :icon="mdiBellOutline"
        size="lg"
        :label="badgeVisible ? `Notifications : ${badgeContent} non lues` : 'Notifications'"
        @click="openNotifications()"
      />
    </v-badge>
  </header>
</template>

<script setup lang="ts">
import AppLogo from '@/components/app/AppLogo.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useNotificationsScreen } from '@/composables/notifications/useNotificationsScreen'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { mdiBellOutline } from '@mdi/js'
import { computed } from 'vue'

const notificationsStore = useNotificationsStore()
const { open: openNotifications } = useNotificationsScreen()

const badgeVisible = computed(() => notificationsStore.unreadCount > 0 && !notificationsStore.badgeSeen)
const badgeContent = computed(() => (notificationsStore.unreadCount > 99 ? '99+' : String(notificationsStore.unreadCount)))
</script>

<style scoped>
/* Sous la zone sécurisée (encoche). Hauteur utile 52 px (= `--mobile-header-h`). */
.app-mobile-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  height: var(--mobile-header-h);
  padding: env(safe-area-inset-top) 8px 0 16px;
}
</style>
