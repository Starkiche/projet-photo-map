<template>
  <!-- Rubrique du profil de quelqu'un d'autre (albums, globe, adresses, statistiques) : bandeau collé
       en haut. À gauche, « ← [photo] Albums de Léa », qui ramène à son profil — un vrai lien, pas
       « page précédente », pour qu'il marche aussi en arrivant par un lien partagé. À droite, ses
       quatre rubriques, pour passer de l'une à l'autre sans repasser par le profil.
       Téléphone : à gauche seulement la flèche et la photo ; les rubriques en icônes, celle où l'on
       est avec son nom. Affiché par AppLayoutDefault.vue (route avec `meta.profileSection`, profil
       d'un autre). -->
  <nav class="profile-context-bar" aria-label="Profil consulté">
    <RouterLink :to="backRoute" class="profile-context-bar__link" :title="backToMyAddresses ? 'Retour à mes adresses' : undefined">
      <v-icon :icon="mdiArrowLeft" size="20" class="profile-context-bar__back" />
      <v-avatar size="32" color="primary" class="profile-context-bar__avatar">
        <v-img v-if="avatarUrl" :src="avatarUrl" :alt="''" cover />
        <span v-else class="profile-context-bar__initial">{{ initial }}</span>
      </v-avatar>
      <span class="profile-context-bar__title">
        {{ sectionLabel }} de <strong>{{ name }}</strong>
      </span>
      <span class="sr-only">{{ backToMyAddresses ? '— retour à mes adresses' : `— retour au profil de ${name}` }}</span>
    </RouterLink>

    <div class="profile-context-bar__sections" role="list" aria-label="Rubriques">
      <RouterLink
        v-for="s in PROFILE_SECTIONS"
        :key="s.value"
        role="listitem"
        :to="profileSectionRoute(username, s.value)"
        class="profile-context-bar__section"
        :class="{ 'profile-context-bar__section--active': s.value === section }"
        :aria-current="s.value === section ? 'page' : undefined"
        :title="s.label"
      >
        <v-icon :icon="s.icon" size="18" />
        <span class="profile-context-bar__section-label">{{ s.value === 'stats' ? 'Stats' : s.label }}</span>
      </RouterLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
import RouteName from '@/router/RouteName'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { ADDRESSES_BACK_QUERY, ADDRESSES_BACK_VALUE } from '@/views/adressesPage/adressesBackLink'
import { PROFILE_SECTIONS, profileSectionRoute, type ProfileSection } from '@/views/homePage/helpers/profileSections'
import { mdiArrowLeft } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps<{ username: string; section: ProfileSection }>()

const route = useRoute()
const authStore = useAuthStore()

// Adresses d'un autre ouvertes depuis le panneau « Adresses de la communauté » : la flèche ramène à
// ses propres adresses (là d'où l'on vient) plutôt qu'au profil de la personne.
const backToMyAddresses = computed(
  () =>
    props.section === 'adresses' &&
    route.query[ADDRESSES_BACK_QUERY] === ADDRESSES_BACK_VALUE &&
    !!authStore.currentUsername
)
const backRoute = computed(() =>
  backToMyAddresses.value
    ? { name: RouteName.ADRESSES, params: { username: authStore.currentUsername } }
    : { name: RouteName.USER_PROFILE, params: { username: props.username } }
)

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
  gap: 12px;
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
  padding: 6px 12px 6px 6px;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-on-surface));
  text-decoration: none;
  transition: background 0.2s ease;
}

.profile-context-bar__link:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.profile-context-bar__link:focus-visible,
.profile-context-bar__section:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.profile-context-bar__back,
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

/* Rubriques : pastilles, celle où l'on est remplie. */
.profile-context-bar__sections {
  display: flex;
  flex-shrink: 0;
  gap: 4px;
  margin-left: auto;
  padding: 3px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.profile-context-bar__section {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border-radius: var(--pm-radius-pill);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.profile-context-bar__section:hover {
  color: rgb(var(--v-theme-on-surface));
}

.profile-context-bar__section--active {
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
  color: rgb(var(--v-theme-primaryText));
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Tablette : rubriques en icônes, sauf celle où l'on est. */
@media (max-width: 1023px) {
  .profile-context-bar__section:not(.profile-context-bar__section--active) .profile-context-bar__section-label {
    display: none;
  }

  .profile-context-bar__section:not(.profile-context-bar__section--active) {
    padding: 0 10px;
  }
}

/* Mobile : à gauche la flèche et la photo seulement ; place laissée à droite pour la pastille des
   notifications (AppNavMobile.vue). */
@media (max-width: 559px) {
  .profile-context-bar {
    gap: 6px;
    padding: 0 60px 0 6px;
  }

  .profile-context-bar__link {
    gap: 4px;
    padding: 4px;
  }

  .profile-context-bar__title {
    display: none;
  }

  /* Très petits écrans : la rangée défile plutôt que de passer sous la pastille. */
  .profile-context-bar__sections {
    flex-shrink: 1;
    min-width: 0;
    margin-left: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .profile-context-bar__sections::-webkit-scrollbar {
    display: none;
  }

  .profile-context-bar__section,
  .profile-context-bar__section:not(.profile-context-bar__section--active) {
    flex-shrink: 0;
    height: 32px;
    padding: 0 8px;
  }

  .profile-context-bar__section--active {
    padding: 0 11px;
  }
}
</style>
