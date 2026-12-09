<template>
  <!-- Contenu de la liste des notifications, commun au menu de la cloche (PC, NotificationBell.vue)
       et à l'écran plein écran du mobile (NotificationsScreen.vue) : en-tête (retour sur mobile,
       titre, réglages), filtres, sections « Cette semaine » / « Plus anciennes », état vide. -->
  <div class="notif-panel" :class="`notif-panel--${mode}`">
    <!-- Textes en blanc fixe (pas BaseTypography, dont la couleur "white" suit le thème). -->
    <header class="notif-panel__header">
      <PmIconBtn v-if="mode === 'screen'" :icon="mdiArrowLeft" label="Retour" tone="light" @click="emit('back')" />
      <div class="notif-panel__title">Notifications</div>
      <PmIconBtn :icon="mdiCogOutline" label="Réglages des notifications" tone="light" @click="goToSettings" />
      <PmIconBtn v-if="mode === 'menu'" :icon="mdiClose" label="Fermer" tone="light" @click="emit('close')" />
    </header>

    <div class="notif-panel__filters" role="toolbar" aria-label="Filtrer les notifications">
      <PmChip
        v-for="item in FILTERS"
        :key="item.value"
        size="sm"
        :text="item.label"
        :active="store.filter === item.value"
        @click="store.setFilter(item.value)"
      />
    </div>

    <div class="notif-panel__list">
      <!-- Remonté à chaque ouverture : l'état du téléphone a pu changer entre-temps. -->
      <PushEnableCard v-if="mode === 'screen'" @navigate="emit('close')" />

      <template v-if="store.isLoadingList && !store.notifications.length">
        <v-skeleton-loader v-for="n in 4" :key="n" type="list-item-avatar-two-line" />
      </template>

      <div v-else-if="!store.notifications.length" class="notif-panel__empty">
        <div class="notif-panel__empty-icon">
          <v-icon :icon="emptyState.icon" size="32" color="primaryText" />
        </div>
        <div class="pm-text-lg font-weight-bold">{{ emptyState.title }}</div>
        <div class="pm-text-sm text-medium-emphasis">{{ emptyState.text }}</div>
        <PmBtn v-if="emptyState.action" size="sm" variant="outline" :text="emptyState.action.label" class="mt-3" @click="emptyState.action.run()" />
      </div>

      <template v-else>
        <section v-for="section in sections" :key="section.key">
          <h3 class="notif-panel__section">{{ section.title }}</h3>
          <NotificationRow v-for="notif in section.items" :key="notif.id" :notif="notif" @close="emit('close')" />
        </section>
        <div v-if="store.hasMore" class="d-flex justify-center py-3">
          <PmBtn variant="text" size="sm" text="Voir plus" :loading="store.isLoadingMore" @click="store.loadMore()" />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import NotificationRow from '@/components/app/NotificationRow.vue'
import PushEnableCard from '@/components/app/PushEnableCard.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { Notification, NotificationFilter } from '@/services/notificationsService'
import { useNotificationsStore } from '@/stores/notificationsStore'
import {
  mdiAccountGroupOutline,
  mdiArrowLeft,
  mdiBellCheckOutline,
  mdiClose,
  mdiCogOutline,
  mdiHeartOutline,
  mdiTrophyOutline
} from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{
  // menu : déroulant de la cloche (PC) ; screen : écran plein écran (mobile).
  mode: 'menu' | 'screen'
}>()
const emit = defineEmits<{ back: []; close: [] }>()

const store = useNotificationsStore()

const FILTERS: { value: NotificationFilter; label: string }[] = [
  { value: 'all', label: 'Toutes' },
  { value: 'social', label: 'Social' },
  { value: 'shared', label: 'Partages' },
  { value: 'challenge', label: 'Défi' }
]

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

const sections = computed(() => {
  const weekStart = Date.now() - WEEK_MS
  const thisWeek: Notification[] = []
  const older: Notification[] = []
  for (const notif of store.notifications) {
    ;(new Date(notif.createdAt).getTime() >= weekStart ? thisWeek : older).push(notif)
  }
  return [
    { key: 'week', title: 'Cette semaine', items: thisWeek },
    { key: 'older', title: 'Plus anciennes', items: older }
  ].filter((section) => section.items.length)
})

const goTo = (to: Parameters<typeof router.push>[0]) => {
  // Menu (PC) : fermé avant de partir. Écran (mobile) : il se ferme de lui-même en changeant de page.
  if (props.mode === 'menu') emit('close')
  void router.push(to)
}

const goToSettings = () => goTo({ name: RouteName.SETTINGS, query: { section: 'notifications' } })

interface IEmptyState {
  icon: string
  title: string
  text: string
  action?: { label: string; run: () => void }
}

const EMPTY_STATES: Record<NotificationFilter, IEmptyState> = {
  all: {
    icon: mdiBellCheckOutline,
    title: 'Vous êtes à jour ✨',
    text: 'Vos nouvelles notifications apparaîtront ici.'
  },
  social: {
    icon: mdiHeartOutline,
    title: 'Pas encore de j’aime ni de commentaire',
    text: 'Partagez un album pour vous faire remarquer : abonnements, j’aime et commentaires arriveront ici.'
  },
  shared: {
    icon: mdiAccountGroupOutline,
    title: 'Rien de partagé pour l’instant',
    text: 'Invitez des amis dans un album ou un voyage : leurs réponses arriveront ici.'
  },
  challenge: {
    icon: mdiTrophyOutline,
    title: 'Vos badges apparaîtront ici',
    text: 'Le défi du jour vous attend : de quoi décrocher vos premiers succès.',
    action: { label: 'Jouer au défi', run: () => goTo({ name: RouteName.CHALLENGES }) }
  }
}

const emptyState = computed(() => EMPTY_STATES[store.filter])
</script>

<style scoped>
.notif-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: rgb(var(--v-theme-surface));
}

.notif-panel--screen {
  height: 100%;
}

.notif-panel__header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  min-height: 56px;
  padding: 8px 8px 8px 16px;
  color: rgb(var(--v-theme-pmWhite));
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)) 0%, rgba(var(--v-theme-primary), var(--pm-alpha-75)) 100%);
}

/* Mobile : sous l'encoche, flèche de retour collée au bord gauche. */
.notif-panel--screen .notif-panel__header {
  padding: calc(8px + env(safe-area-inset-top)) 8px 8px;
}

.notif-panel__title {
  flex: 1;
  min-width: 0;
  font-size: var(--pm-text-2xl);
  font-weight: 700;
  line-height: 1.3;
}

.notif-panel__filters {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  padding: 12px 16px;
  overflow-x: auto;
  scrollbar-width: none;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.notif-panel__filters::-webkit-scrollbar {
  display: none;
}

.notif-panel__list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.notif-panel--menu .notif-panel__list {
  max-height: 60vh;
}

.notif-panel--screen .notif-panel__list {
  padding-bottom: env(safe-area-inset-bottom);
}

.notif-panel__section {
  margin: 0;
  padding: 14px 16px 6px;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.notif-panel__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 48px 32px 56px;
  text-align: center;
}

.notif-panel__empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  margin-bottom: 10px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}
</style>
