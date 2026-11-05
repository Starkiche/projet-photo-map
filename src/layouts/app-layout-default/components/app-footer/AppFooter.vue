<template>
  <!-- Pied de page (PC uniquement) : à gauche le logo et une phrase ; à droite trois colonnes de liens (Découvrir, Aide, Informations) ; dessous une ligne
       fine (copyright). Fond clair teinté de vert, liens soulignés en glissant au survol. -->
  <v-footer id="footer">
    <div class="footer">
      <div class="footer__main">
        <div class="footer__brand">
          <img :src="logoNameImage" class="footer__logo" alt="PhotoMap" />
          <p class="footer__tagline">Vos voyages, photo par photo, sur la carte.</p>
        </div>

        <nav v-for="column in columns" :key="column.title" class="footer__col" :aria-label="column.title">
          <span class="footer__col-title">{{ column.title }}</span>
          <router-link v-for="link in column.links" :key="link.label" :to="link.to" class="footer__link">
            {{ link.label }}
          </router-link>
        </nav>
      </div>

      <div class="footer__bottom">
        <span>© {{ year }} PhotoMap</span>
        <span class="footer__dot" />
        <span>Fait avec soin pour les voyageurs</span>
      </div>
    </div>
  </v-footer>
</template>

<script lang="ts" setup>
import '@fontsource-variable/fraunces'
import logoNameDarkImage from '@/assets/images/app_logo/logo_name_dark.png'
import logoNameLightImage from '@/assets/images/app_logo/logo_name.png'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const themeStore = useThemeStore()
const logoNameImage = computed(() => (themeStore.isDarkMode ? logoNameDarkImage : logoNameLightImage))
const year = new Date().getFullYear()

const authStore = useAuthStore()
const route = useRoute()

// « Découvrir » : pages de l'appli pour un utilisateur connecté ; sur /bienvenue et ses pages de
// présentation (et pour un visiteur sans compte), les pages de présentation des fonctionnalités.
const APP_LINKS = [
  { label: "Fil d'actualité", to: { name: RouteName.EXPLORE, query: { tab: 'feed' } } },
  { label: 'Adresses de la communauté', to: { name: RouteName.EXPLORE, query: { tab: 'addressLists' } } },
  { label: 'Défi du jour', to: { name: RouteName.CHALLENGES } }
]
const PRESENTATION_LINKS = [
  { label: 'Créez vos albums', to: { name: RouteName.LANDING_FEATURE, params: { slug: 'albums' } } },
  { label: 'Qui voit quoi', to: { name: RouteName.LANDING_FEATURE, params: { slug: 'visibilite' } } },
  { label: 'Vos bonnes adresses', to: { name: RouteName.LANDING_FEATURE, params: { slug: 'adresses' } } },
  { label: 'Préparez un voyage', to: { name: RouteName.LANDING_FEATURE, params: { slug: 'planifier' } } },
  { label: 'La communauté', to: { name: RouteName.LANDING, hash: '#communaute' } }
]
const isPresentation = computed(
  () => !authStore.isAuthenticated || route.name === RouteName.LANDING || route.name === RouteName.LANDING_FEATURE
)

const columns = computed(() => [
  { title: 'Découvrir', links: isPresentation.value ? PRESENTATION_LINKS : APP_LINKS },
  ...OTHER_COLUMNS
])

const OTHER_COLUMNS = [
  {
    title: 'Aide',
    links: [
      { label: "Centre d'aide", to: { name: RouteName.HELP } },
      { label: 'Contact', to: { name: RouteName.CONTACT } }
    ]
  },
  {
    title: 'Informations',
    links: [
      { label: 'À propos', to: { name: RouteName.ABOUT } },
      { label: 'Mentions légales', to: { name: RouteName.MENTIONS_LEGALES } },
      { label: "Conditions d'utilisation", to: { name: RouteName.CGU } }
    ]
  }
]
</script>

<style scoped>
#footer {
  /* #main est une colonne flex de hauteur bornée : sans ça, sur une page plus haute que l'écran, le
     pied de page serait écrasé au lieu de défiler. */
  flex-shrink: 0;
  flex-grow: 0;
  display: block;
  /* Au-dessus des fonds décoratifs fixes (ciel étoilé des pages de présentation), sur un fond
     opaque : la teinte verte est posée sur la couleur de surface, rien ne transparaît. */
  position: relative;
  z-index: 1;
  padding: 0;
  background:
    radial-gradient(circle at 12% 0%, rgba(var(--v-theme-primary), var(--pm-alpha-8)), transparent 45%),
    linear-gradient(rgba(var(--v-theme-primary), var(--pm-alpha-4)), rgba(var(--v-theme-primary), var(--pm-alpha-4))),
    rgb(var(--v-theme-surface));
  border-top: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.footer {
  max-width: 1160px;
  margin: 0 auto;
  padding: 40px 32px 20px;
}

.footer__main {
  display: grid;
  grid-template-columns: minmax(240px, 1.6fr) repeat(3, minmax(0, 1fr));
  gap: 32px;
}

.footer__logo {
  display: block;
  height: 34px;
  width: auto;
}

.footer__tagline {
  max-width: 280px;
  margin: 12px 0 0;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-xl);
  font-weight: 600;
  line-height: 1.3;
  color: rgb(var(--v-theme-on-surface));
}

.footer__col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.footer__col-title {
  margin-bottom: 2px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

/* Lien : soulignement qui glisse depuis la gauche au survol. */
.footer__link {
  position: relative;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
  text-decoration: none;
  transition: color 0.2s ease;
}

.footer__link::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -2px;
  height: 1.5px;
  border-radius: 1px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.25s ease;
}

.footer__link:hover {
  color: rgb(var(--v-theme-primary)) !important;
}

.footer__link:hover::after {
  transform: scaleX(1);
}

.footer__bottom {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 32px;
  padding-top: 16px;
  border-top: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-12));
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.footer__dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
}

/* PC étroit : marque au-dessus, colonnes de liens dessous. */
@media (max-width: 1023px) {
  .footer__main {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .footer__brand {
    grid-column: 1 / -1;
  }
}
</style>
