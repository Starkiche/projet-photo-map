<template>
  <!-- Rubrique du profil de quelqu'un d'autre (albums, globe, adresses, statistiques) : bandeau collé
       en haut, « ← [photo] Albums de Léa ». Tout le bandeau ramène à son profil — un vrai lien,
       pas « page précédente », pour qu'il marche aussi en arrivant par un lien partagé. Affiché
       par AppLayoutDefault.vue (route avec `meta.profileSection`, profil d'un autre). -->
  <nav class="profile-context-bar" aria-label="Profil consulté">
    <RouterLink :to="{ name: RouteName.USER_PROFILE, params: { username } }" class="profile-context-bar__link">
      <v-icon :icon="mdiArrowLeft" size="20" class="profile-context-bar__back" />
      <v-avatar size="32" color="primary" class="profile-context-bar__avatar">
        <v-img v-if="avatarUrl" :src="avatarUrl" :alt="''" cover />
        <span v-else class="profile-context-bar__initial">{{ initial }}</span>
      </v-avatar>
      <span class="profile-context-bar__title">
        {{ sectionLabel }} de <strong>{{ name }}</strong>
      </span>
      <span class="sr-only">— retour à son profil</span>
    </RouterLink>
  </nav>
</template>

<script setup lang="ts">
import RouteName from '@/router/RouteName'
import { usersService } from '@/services/usersService'
import { PROFILE_SECTIONS, type ProfileSection } from '@/views/homePage/helpers/profileSections'
import { mdiArrowLeft } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const props = defineProps<{ username: string; section: ProfileSection }>()

// Nom d'affichage et photo du profil (le pseudo en attendant, ou si le profil ne répond pas).
const displayName = ref<string>()
const avatarUrl = ref<string>()
watch(
  () => props.username,
  (username) => {
    displayName.value = undefined
    avatarUrl.value = undefined
    usersService
      .getByUsername(username)
      .then((profile) => {
        if (username !== props.username) return
        displayName.value = profile.displayName
        avatarUrl.value = profile.avatarUrl
      })
      .catch(() => {})
  },
  { immediate: true }
)

const name = computed(() => displayName.value || props.username)
const initial = computed(() => name.value.charAt(0).toUpperCase())
const sectionLabel = computed(() => PROFILE_SECTIONS.find((s) => s.value === props.section)?.label ?? '')
</script>

<style scoped>
/* Collé en haut de #main (le conteneur qui défile), au-dessus des contrôles des cartes (1000), sous
   la pastille des notifications (1006, mobile) et les fiches / overlays (1900+). Hauteur : celle
   que AppLayoutDefault.vue retire aux pages carte plein cadre (`--profile-bar-h`). */
.profile-context-bar {
  position: sticky;
  top: 0;
  z-index: 1001;
  display: flex;
  align-items: center;
  height: var(--profile-bar-h, 56px);
  padding: 0 16px;
  background: rgba(var(--v-theme-mainBg), var(--pm-alpha-90));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.profile-context-bar__link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  max-width: 100%;
  padding: 6px 12px 6px 6px;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-on-surface));
  text-decoration: none;
  transition: background 0.2s ease;
}

.profile-context-bar__link:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.profile-context-bar__link:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.profile-context-bar__back {
  flex-shrink: 0;
}

.profile-context-bar__avatar {
  flex-shrink: 0;
}

.profile-context-bar__initial {
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.profile-context-bar__title {
  overflow: hidden;
  font-size: var(--pm-text-lg);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.profile-context-bar__title strong {
  font-weight: 800;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Mobile : place laissée à droite pour la pastille des notifications (AppNavMobile.vue). */
@media (max-width: 559px) {
  .profile-context-bar {
    padding: 0 60px 0 8px;
  }
}
</style>
