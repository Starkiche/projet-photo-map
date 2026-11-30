<template>
  <!-- Notifications sur mobile : écran plein écran rangé « à droite » de la page. À l'ouverture, la
       page part un peu vers la gauche pendant que l'écran arrive de la droite ; l'inverse au retour.
       Ouvert / fermé par l'URL (?notifications=1, cf. useNotificationsScreen.ts) : le retour du
       téléphone le ferme, la page dessous reste telle quelle. -->
  <Transition name="notif-screen">
    <div v-if="isOpen" class="notif-screen" role="dialog" aria-label="Notifications">
      <NotificationsPanel mode="screen" @back="close" />
    </div>
  </Transition>
</template>

<script setup lang="ts">
import NotificationsPanel from '@/components/app/NotificationsPanel.vue'
import { useNotificationsScreen } from '@/composables/notifications/useNotificationsScreen'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { onBeforeUnmount, watch } from 'vue'

const store = useNotificationsStore()
const { isOpen, close } = useNotificationsScreen()

// Glissement de la page dessous (#main et barre du bas) : classes posées sur <html>, le temps de
// l'animation pour `--anim` (la transition reste sinon celle de Vuetify), tant que l'écran est
// ouvert pour `--open`.
const OPEN_CLASS = 'pm-notif-screen--open'
const ANIM_CLASS = 'pm-notif-screen--anim'
const ANIM_MS = 320
let animTimer: ReturnType<typeof setTimeout> | null = null

const slideUnderlay = (open: boolean) => {
  const root = document.documentElement
  root.classList.add(ANIM_CLASS)
  root.classList.toggle(OPEN_CLASS, open)
  if (animTimer) clearTimeout(animTimer)
  animTimer = setTimeout(() => root.classList.remove(ANIM_CLASS), ANIM_MS)
}

watch(
  isOpen,
  (open, wasOpen) => {
    if (open === !!wasOpen) return
    // Page rechargée écran ouvert : pas d'animation de la page dessous.
    if (wasOpen === undefined) document.documentElement.classList.toggle(OPEN_CLASS, open)
    else slideUnderlay(open)
    if (open) store.openList()
    else store.closeList()
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  if (animTimer) clearTimeout(animTimer)
  document.documentElement.classList.remove(OPEN_CLASS, ANIM_CLASS)
  if (isOpen.value) store.closeList()
})
</script>

<style scoped>
/* Au-dessus de la barre du bas, de la pastille des notifications (1006) et des barres de sélection
   des pages (1010) ; sous les fenêtres, menus et messages de Vuetify (2000+). */
.notif-screen {
  position: fixed;
  inset: 0;
  z-index: 1015;
  display: flex;
  flex-direction: column;
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-lg);
}

.notif-screen > * {
  flex: 1;
  min-height: 0;
}

.notif-screen-enter-active,
.notif-screen-leave-active {
  transition: transform 0.32s cubic-bezier(0.32, 0.72, 0, 1);
}

.notif-screen-enter-from,
.notif-screen-leave-to {
  transform: translateX(100%);
}

@media (prefers-reduced-motion: reduce) {
  .notif-screen-enter-active,
  .notif-screen-leave-active {
    transition: none;
  }
}
</style>

<style>
/* Page dessous : glisse d'un tiers vers la gauche, en même temps que l'écran arrive. */
html.pm-notif-screen--anim #main,
html.pm-notif-screen--anim .app-nav-mobile {
  transition: transform 0.32s cubic-bezier(0.32, 0.72, 0, 1) !important;
}

html.pm-notif-screen--open #main,
html.pm-notif-screen--open .app-nav-mobile {
  transform: translateX(-30%) !important;
}

@media (prefers-reduced-motion: reduce) {
  html.pm-notif-screen--anim #main,
  html.pm-notif-screen--anim .app-nav-mobile {
    transition: none !important;
  }
}
</style>
