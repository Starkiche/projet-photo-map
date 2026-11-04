<template>
  <nav>
    <v-app-bar :elevation="0" class="px-lg-10 px-md-2">
      <template v-slot:prepend>
        <RouterLink :to="homeRoute()" id="nav_home" class="d-flex align-center px-4">
          <img :src="logoNameImage" id="nav_home_logo" :height="logoNameHeight" alt="photo-map-logo" />
        </RouterLink>

        <div class="ms-8 me-4">
          <!-- Photos, Adresses, Explorer (avec le défi du jour), Profil, puis Planifier un voyage à
               part ; sous-menus dans la sidebar de gauche (AppLayoutDefault.vue).
               Rubrique de la page affichée soulignée. -->
          <template v-if="isAuthenticated">
            <BaseMenuLink
              :prepend-icon="mdiImageMultipleOutline"
              buttonText="Photos"
              class="mx-2"
              :class="{ 'nav-link--active': navSection === 'photos' }"
              @click="goToOwn(RouteName.VOYAGES)"
            />
            <BaseMenuLink
              :prepend-icon="mdiSilverwareForkKnife"
              buttonText="Adresses"
              class="mx-2"
              :class="{ 'nav-link--active': navSection === 'adresses' }"
              @click="goToOwn(RouteName.ADRESSES)"
            />
          </template>
          <BaseMenuLink
            v-if="!isAuthenticated"
            :prepend-icon="mdiHomeOutline"
            buttonText="Accueil"
            class="mx-3"
            @click="goToLanding()"
          />
          <!-- Explorer (le défi du jour en fait partie : sa pastille "NEW" est dans la sidebar). -->
          <BaseMenuLink
            :prepend-icon="mdiCompassOutline"
            buttonText="Explorer"
            class="mx-2"
            :class="{ 'nav-link--active': navSection === 'explorer' }"
            @click="goToExplorePage()"
          />
          <BaseMenuLink
            v-if="isAuthenticated"
            :prepend-icon="mdiAccountCircleOutline"
            buttonText="Profil"
            class="mx-2"
            :class="{ 'nav-link--active': navSection === 'profil' }"
            @click="goToOwn(RouteName.USER_PROFILE)"
          />
          <!-- À part (pas dans Profil) : séparé par un trait. -->
          <span v-if="isAuthenticated" class="nav-sep" />
          <BaseMenuLink
            v-if="isAuthenticated"
            :prepend-icon="mdiMapMarkerPath"
            buttonText="Planifier un voyage"
            class="mx-2"
            :class="{ 'nav-link--active': navSection === 'plans' }"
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
import { useNavSection } from '@/composables/utils/useNavSection'
import {
  mdiAccountCircleOutline,
  mdiAccountPlusOutline,
  mdiChartBar,
  mdiCog,
  mdiLifebuoy,
  mdiCompassOutline,
  mdiHelpCircleOutline,
  mdiHomeOutline,
  mdiImageMultipleOutline,
  mdiSilverwareForkKnife,
  mdiLogin,
  mdiLogout,
  mdiMapMarkerPath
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


const goToLanding = async () => {
  router.push({ name: RouteName.LANDING })
}

const goToAdminPage = async () => {
  router.push({ name: RouteName.ADMIN })
}

// Page de son propre profil (albums, adresses, profil).
const goToOwn = (name: string) => {
  if (!authStore.currentUsername) return
  router.push({ name, params: { username: authStore.currentUsername } })
}

const navSection = useNavSection()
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

.nav-sep {
  display: inline-block;
  width: 1px;
  height: 22px;
  margin: 0 6px;
  vertical-align: middle;
  background: rgba(var(--v-border-color), 0.25);
}

</style>

<!-- Pas scoped : la classe est posée sur le bouton interne de BaseMenuLink, et le libellé
     (BaseTypography) a sa propre couleur en style inline. -->
<style>
.nav-link--active,
.nav-link--active .v-icon,
.nav-link--active p,
.nav-link--active span {
  color: rgb(var(--v-theme-primary)) !important;
}

.nav-link--active {
  background: rgba(var(--v-theme-primary), 0.12) !important;
  border-radius: 999px !important;
}

.nav-link--active p,
.nav-link--active span {
  font-weight: 800 !important;
}
</style>
