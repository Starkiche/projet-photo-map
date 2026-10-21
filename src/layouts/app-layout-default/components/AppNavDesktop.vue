<template>
  <nav>
    <v-app-bar :elevation="0" class="px-lg-10 px-md-2">
      <template v-slot:prepend>
        <RouterLink :to="homeRoute()" id="nav_home" class="d-flex align-center px-4">
          <img :src="logoNameImage" id="nav_home_logo" :height="logoNameHeight" alt="photo-map-logo" />
        </RouterLink>

        <div class="ms-8 me-4">
          <template v-if="isAuthenticated">
            <BaseMenuLink
              :prepend-icon="mdiAccountCircleOutline"
              buttonText="Mon profil"
              class="mx-3"
              @click="goToProfile()"
            />
          </template>
          <BaseMenuLink
            v-if="!isAuthenticated"
            :prepend-icon="mdiHomeOutline"
            buttonText="Accueil"
            class="mx-3"
            @click="goToLanding()"
          />
          <BaseMenuLink
            :prepend-icon="mdiCompassOutline"
            buttonText="Explorer"
            class="mx-3"
            @click="goToExplorePage()"
          />
          <!-- Défi quotidien, avec la pastille "NEW" tant que le défi du jour n'a pas été commencé. -->
          <span v-if="isAuthenticated" class="nav-challenge-link">
            <BaseMenuLink :prepend-icon="mdiMapMarkerQuestionOutline" buttonText="Défi" class="mx-3" @click="goToChallenges()" />
            <span v-if="showNewBadge" class="nav-new-chip">NEW</span>
          </span>
          <BaseMenuLink
            v-if="isAuthenticated"
            :prepend-icon="mdiMapMarkerPath"
            buttonText="Planifier un voyage"
            class="mx-3"
            @click="goToTripPlans()"
          />
        </div>
      </template>

      <template v-slot:append>
        <template v-if="lgAndUp">
          <div class="px-5 d-flex align-center ga-2">
            <DarkModeToggle />
            <!-- Aide : même bouton rond que le thème, mis en avant quand on est sur une page d'aide. -->
            <RouterLink
              v-if="isAuthenticated"
              :to="{ name: RouteName.HELP }"
              class="nav-help-btn"
              :class="{ 'nav-help-btn--active': isOnHelpPage }"
              aria-label="Aide"
              title="Aide"
            >
              <v-icon :icon="mdiHelpCircleOutline" size="18" />
            </RouterLink>
          </div>
          <NotificationBell v-if="isAuthenticated" class="mx-1" />
          <template v-if="!isAuthenticated">
            <BaseBtnPrimary text="S'inscrire" variant="outlined" class="mx-1" @click="goToRegister()" />
            <BaseBtnPrimary text="Se connecter" class="mx-3" @click="openAuthModal()" />
          </template>
        </template>
        <template v-else>
          <NotificationBell v-if="isAuthenticated" class="mx-1" />
          <v-btn :prepend-icon="mdiCog" variant="text" @click="infoSheet = true"> Réglages </v-btn>
        </template>
      </template>
    </v-app-bar>
  </nav>

  <v-bottom-sheet v-model="infoSheet" max-width="500">
    <v-card>
      <v-card-title class="pa-4 pb-2">Réglages</v-card-title>

      <v-list>
        <v-list-item>
          <div class="d-flex align-center justify-space-between">
            <BaseTypography text="Thème" :variant="ITypographyVariant.body1" />
            <DarkModeToggle />
          </div>
        </v-list-item>

        <v-divider />

        <v-list-item
          v-if="isAuthenticated"
          :to="{ name: RouteName.HELP }"
          :prepend-icon="mdiLifebuoy"
          title="Aide"
          @click="infoSheet = false"
        />
        <v-list-item v-if="isAdmin" @click="goToAdminPage()" :prepend-icon="mdiChartBar" title="Administration" />
        <v-list-item
          v-if="isAuthenticated"
          @click="onLogout()"
          :prepend-icon="mdiLogout"
          title="Se déconnecter"
          class="text-error"
        />
        <template v-else>
          <v-list-item @click="openAuthModal()" :prepend-icon="mdiLogin" title="Connexion" />
          <v-list-item @click="goToRegister()" :prepend-icon="mdiAccountPlusOutline" title="S'inscrire" />
        </template>
      </v-list>

      <div class="pa-4">
        <v-btn block variant="outlined" @click="infoSheet = false">Fermer</v-btn>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import logoNameDarkImage from '@/assets/images/app_logo/logo_name_dark.png'
import logoNameLightImage from '@/assets/images/app_logo/logo_name.png'
import AuthModal from '@/components/app/AuthModal.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import ModalConfirmLogout from '@/components/app/ModalConfirmLogout.vue'
import NotificationBell from '@/components/app/NotificationBell.vue'
import BaseMenuLink from '@/components/ui-kit/containment/base-menu-link/BaseMenuLink.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { useThemeStore } from '@/stores/themeStore'
import { useChallengeNewBadge } from '@/composables/challenge/useChallengeNewBadge'
import {
  mdiAccountCircleOutline,
  mdiAccountPlusOutline,
  mdiChartBar,
  mdiCog,
  mdiLifebuoy,
  mdiCompassOutline,
  mdiHelpCircleOutline,
  mdiHomeOutline,
  mdiLogin,
  mdiLogout,
  mdiMapMarkerPath,
  mdiMapMarkerQuestionOutline
} from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'

const authStore = useAuthStore()
const themeStore = useThemeStore()
const logoNameImage = computed(() => (themeStore.isDarkMode ? logoNameDarkImage : logoNameLightImage))
// Les deux exports ont un cadrage différent (la version claire a moins de marge autour du
// dessin) : à hauteur de fichier égale, elle paraît plus grande. On compense en ciblant la même
// hauteur visible du dessin plutôt que la même hauteur de fichier.
const logoNameHeight = computed(() => (themeStore.isDarkMode ? '40px' : '36px'))
const isAuthenticated = computed(() => authStore.isAuthenticated)
const isAdmin = computed(() => authStore.isAdmin)
const { homeRoute } = useHomeRoute()
const modalStore = useModalStore()
const notificationsStore = useNotificationsStore()
const { lgAndUp } = useDisplay()
const infoSheet = ref(false)
const route = useRoute()
const isOnHelpPage = computed(() => route.name === RouteName.HELP || route.name === RouteName.HELP_TOPIC)

// Le polling des notifications suit l'état de connexion plutôt que le cycle de vie du composant
// (la navbar reste montée en permanence, mais on ne doit interroger l'API que si un utilisateur
// est bien connecté — et arrêter proprement à la déconnexion).
watch(
  isAuthenticated,
  (authenticated) => (authenticated ? notificationsStore.startPolling() : notificationsStore.stopPolling()),
  { immediate: true }
)

const openAuthModal = () => {
  infoSheet.value = false
  modalStore.open({ component: AuthModal })
}

const goToRegister = () => {
  infoSheet.value = false
  router.push({ name: RouteName.REGISTER })
}

const onLogout = () => {
  infoSheet.value = false
  modalStore.open({
    component: ModalConfirmLogout,
    componentProps: {
      onConfirmed: () => {
        authStore.logout()
        router.push({ name: RouteName.LANDING })
      }
    }
  })
}

const goToExplorePage = async () => {
  router.push({ name: RouteName.EXPLORE, query: { tab: 'feed' } })
}

const goToTripPlans = async () => {
  router.push({ name: RouteName.TRIP_PLANS })
}

const { showNewBadge } = useChallengeNewBadge()
const goToChallenges = async () => {
  router.push({ name: RouteName.CHALLENGES })
}

const goToLanding = async () => {
  router.push({ name: RouteName.LANDING })
}

const goToAdminPage = async () => {
  router.push({ name: RouteName.ADMIN })
}

const goToProfile = () => {
  if (!authStore.currentUsername) return
  router.push({ name: RouteName.USER_PROFILE, params: { username: authStore.currentUsername } })
}
</script>

<style scoped>
/* Bouton "Aide" : calqué sur DarkModeToggle (rond, contour discret, survol primary). */
.nav-help-btn {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: rgb(var(--v-theme-black700));
  text-decoration: none;
  transition:
    color 0.18s ease,
    border-color 0.18s ease,
    background-color 0.18s ease;
}

.nav-help-btn:hover,
.nav-help-btn--active {
  color: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.08);
}

/* Lien "Défi" + pastille "NEW" violette (défi du jour pas encore ouvert). */
.nav-challenge-link {
  position: relative;
  display: inline-flex;
  /* Comme les v-btn voisins (vertical-align: middle) : sans ça, le wrapper s'aligne sur la ligne de
     base et le bouton "Défi" se retrouve décalé verticalement. */
  vertical-align: middle;
}

.nav-new-chip {
  position: absolute;
  top: -4px;
  right: 0;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 0.6rem;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: 0.04em;
  color: #fff;
  background: #7c3aed;
  pointer-events: none;
}
</style>
