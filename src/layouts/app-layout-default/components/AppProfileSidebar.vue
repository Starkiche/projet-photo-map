<template>
  <v-navigation-drawer
    permanent
    :rail="collapsed"
    :width="PROFILE_SIDEBAR_WIDTH"
    :rail-width="PROFILE_SIDEBAR_RAIL_WIDTH"
    location="left"
    class="app-profile-sidebar"
  >
    <PmIconBtn :icon="collapsed ? mdiChevronDoubleRight : mdiChevronDoubleLeft" :label="collapsed ? 'Agrandir le menu' : 'Réduire le menu'" size="sm" variant="frost" class="sidebar-collapse-btn"
     
      @click="collapsed = !collapsed" />

    <div class="d-flex flex-column" style="height: 100%">
      <div v-if="profile" class="d-flex flex-column align-center text-center py-4 border-b-thin border-b" :class="collapsed ? 'px-1' : 'px-4'">
        <v-avatar :size="collapsed ? 32 : 64" color="primary">
          <v-img v-if="profile.avatarUrl" :src="profile.avatarUrl" :alt="displayName" cover />
          <span v-else class="font-weight-bold text-white" :class="collapsed ? 'pm-text-xs' : 'pm-text-xl font-weight-medium'">{{ initial }}</span>
        </v-avatar>
        <BaseTypography v-if="!collapsed" :text="displayName" :variant="ITypographyVariant.body1" class="font-weight-semiBold mt-2" />
        <ProfileBadges v-if="!collapsed" :catalog="profile.badgeCatalog" :achievements="profile.challengeAchievements" class="mt-2" />
      </div>

      <v-list nav density="comfortable" class="flex-grow-1">
        <!-- Uniquement en visite chez quelqu'un d'autre — pas de sens sur son propre profil. -->
        <template v-if="!isOwnProfile && authStore.currentUsername">
          <v-list-item
            :to="{ name: RouteName.USER_PROFILE, params: { username: authStore.currentUsername } }"
            :prepend-icon="mdiArrowLeft"
            title="Retour à mon profil"
            rounded="lg"
            color="primary"
            class="mx-2 mb-2"
          />
          <v-divider class="mb-2 mx-2" />
        </template>

        <v-list-item
          v-for="item in items"
          :key="item.value"
          :to="item.to"
          :active="'active' in item ? item.active : undefined"
          :prepend-icon="item.icon"
          :title="item.label"
          rounded="lg"
          class="mx-2"
        />
      </v-list>

      <!-- Toujours le stockage du compte connecté (pas celui du profil consulté) : même donnée
           qu'aux réglages (SettingsStorageBar.vue, réutilisé tel quel), il n'existe pas de notion
           de stockage pour un profil qui n'est pas le sien — masqué quand on visite quelqu'un
           d'autre, ou quand le menu est réduit. -->
      <div v-if="isOwnProfile && !collapsed" class="px-4 py-3 border-t-thin border-t">
        <SettingsStorageBar hide-quota-hint />
      </div>
    </div>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import ProfileBadges from '@/components/app/ProfileBadges.vue'
import SettingsStorageBar from '@/views/settingsPage/components/SettingsStorageBar.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService, type PublicProfile } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { PROFILE_SIDEBAR_RAIL_WIDTH, PROFILE_SIDEBAR_WIDTH, useProfileSidebarCollapsed } from '@/composables/utils/useProfileSidebarCollapsed'
import { useProfileNavItems } from '@/composables/utils/useProfileNavItems'
import { useProfileSidebarUsername } from '@/composables/utils/useProfileSidebarUsername'
import RouteName from '@/router/RouteName'
import { ADMIN_ROUTE_NAMES } from '@/router/adminRouteNames'
import { mdiArrowLeft, mdiChevronDoubleLeft, mdiChevronDoubleRight, mdiCogOutline, mdiHelpCircleOutline, mdiShieldAccountOutline } from '@mdi/js'
import { useRoute } from 'vue-router'
import { computed, onMounted, ref, watch, onUnmounted } from 'vue'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'

// `ownMenu` : rubrique « Profil » du menu PC (son profil, statistiques, réglages, aide, et
// administration pour les admins), aussi sur
// les pages sans `:username` (réglages, aide). Sinon : pages du profil de quelqu'un d'autre.
const props = defineProps<{ ownMenu?: boolean }>()

const authStore = useAuthStore()
const route = useRoute()
const collapsed = useProfileSidebarCollapsed()

// Cible le username de la route courante (profil consulté), pas forcément l'utilisateur connecté —
// la sidebar est affichée à l'identique qu'on soit sur son propre profil ou celui de quelqu'un
// d'autre, seul le stockage en bas change (cf. isOwnProfile). Repli via useProfileSidebarUsername()
// pour /album/:folder (VOYAGE_CONSULT), seule route à afficher cette sidebar sans porter elle-même
// de paramètre `:username`.
const routeUsername = useProfileSidebarUsername()
const username = computed(() => (props.ownMenu ? authStore.currentUsername ?? '' : routeUsername.value))
const isOwnProfile = computed(() => authStore.currentUsername === username.value)

const profile = ref<PublicProfile | null>(null)
const displayName = computed(() => profile.value?.displayName || profile.value?.username || username.value)
const initial = computed(() => (displayName.value || '?').charAt(0).toUpperCase())

const loadProfile = async () => {
  if (!username.value) return
  try {
    profile.value = await usersService.getByUsername(username.value)
  } catch {
    profile.value = null
  }
}

onMounted(loadProfile)
watch(username, loadProfile)

// Sa photo de profil / couverture changée : affichée tout de suite.
const onProfileMediaUpdated = (payload: unknown) => {
  const { kind, url } = payload as { kind: 'avatar' | 'cover'; url?: string }
  if (!isOwnProfile.value || !profile.value) return
  profile.value = { ...profile.value, ...(kind === 'avatar' ? { avatarUrl: url } : { coverUrl: url }) }
}
bus.on(EventBusName.PROFILE_MEDIA_UPDATED, onProfileMediaUpdated)
onUnmounted(() => bus.off(EventBusName.PROFILE_MEDIA_UPDATED, onProfileMediaUpdated))

const profileItems = useProfileNavItems(username)
const ownMenuItems = computed(() => {
  const byValue = (value: string) => profileItems.value.find((i) => i.value === value)
  const profil = byValue('profil')
  const stats = byValue('stats')
  const name = route.name as string
  return [
    ...(profil ? [{ ...profil, label: 'MON PROFIL', active: name === RouteName.USER_PROFILE }] : []),
    ...(stats ? [{ ...stats, active: name === RouteName.PROFILE_STATS }] : []),
    { value: 'settings', label: 'RÉGLAGES', icon: mdiCogOutline, to: { name: RouteName.SETTINGS }, active: name === RouteName.SETTINGS },
    { value: 'aide', label: 'AIDE', icon: mdiHelpCircleOutline, to: { name: RouteName.HELP }, active: name === RouteName.HELP || name === RouteName.HELP_TOPIC },
    // Admins seulement (le lien n'est qu'un raccourci : pages et API restent protégées).
    ...(authStore.isAdmin
      ? [{ value: 'admin', label: 'ADMINISTRATION', icon: mdiShieldAccountOutline, to: { name: RouteName.ADMIN }, active: ADMIN_ROUTE_NAMES.includes(name) }]
      : [])
  ]
})
const items = computed(() => (props.ownMenu ? ownMenuItems.value : profileItems.value))
</script>

<style scoped>
.app-profile-sidebar {
  top: 64px !important;
  height: calc(100% - 64px) !important;
}

.sidebar-collapse-btn {
  position: absolute;
  top: 12px;
  right: -14px;
  z-index: 10;
  border-radius: 50%;
  box-shadow: var(--pm-shadow-strong);
  opacity: 0;
  transition: opacity 0.15s ease;
}

/* Visible seulement au survol de la sidebar (ou du bouton lui-même — nécessaire en plus du premier
   sélecteur car il déborde légèrement de la sidebar via `right: -14px`, ce morceau ne compte donc
   pas comme un survol de `.app-profile-sidebar` au sens CSS). */
.app-profile-sidebar:hover .sidebar-collapse-btn,
.sidebar-collapse-btn:hover {
  opacity: 1;
}
</style>
