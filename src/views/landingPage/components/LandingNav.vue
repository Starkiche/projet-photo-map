<template>
  <div class="landing-nav-wrapper">
    <div class="landing-nav" :class="{ 'landing-nav--solid': isSolid }">
      <button type="button" class="pm-btn-reset landing-nav__logo" aria-label="Photo Map, revenir en haut de la page" @click="scrollToTop">
        <AppLogo :height="26" :tone="logoTone" />
      </button>

      <div class="d-flex align-center ga-2">
        <template v-if="!mobile">
          <PmBtn variant="text" size="sm" text="Se connecter" class="landing-nav__link" @click="$emit('open-login')" />
          <PmBtn size="sm" text="S'inscrire" @click="$emit('open-register')" />
        </template>

        <v-menu v-model="menuOpen" location="bottom end" offset="10" transition="scale-transition">
          <template #activator="{ props: menuProps }">
            <PmIconBtn
              :icon="menuOpen ? mdiClose : mdiMenu"
              label="Menu"
              size="lg"
              variant="frost"
              class="landing-nav__burger"
              v-bind="menuProps"
            />
          </template>

          <div class="landing-menu">
            <!-- Téléphone : les deux actions de la nav PC, en tête du menu. -->
            <div v-if="mobile" class="landing-menu__cta">
              <PmBtn block text="S'inscrire gratuitement" :icon="mdiAccountPlusOutline" @click="$emit('open-register')" />
              <PmBtn block variant="outline" text="Se connecter" :icon="mdiLoginVariant" @click="$emit('open-login')" />
            </div>

            <RouterLink
              v-for="link in mainLinks"
              :key="link.title"
              :to="link.to"
              class="landing-menu__row"
            >
              <span class="landing-menu__icon" :class="`landing-menu__icon--${link.tone}`">
                <v-icon :icon="link.icon" size="20" />
              </span>
              <span class="landing-menu__text">
                <span class="landing-menu__title">{{ link.title }}</span>
                <span class="landing-menu__subtitle">{{ link.subtitle }}</span>
              </span>
              <v-icon :icon="mdiChevronRight" size="18" class="landing-menu__chevron" />
            </RouterLink>

            <!-- Pages légales : plus discrètes, côte à côte en pied de menu. -->
            <div class="landing-menu__legal">
              <RouterLink v-for="link in legalLinks" :key="link.title" :to="link.to" class="landing-menu__legal-link">
                <v-icon :icon="link.icon" size="14" />
                {{ link.title }}
              </RouterLink>
            </div>
          </div>
        </v-menu>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import AppLogo from '@/components/app/AppLogo.vue'
import RouteName from '@/router/RouteName'
import {
  mdiAccountPlusOutline,
  mdiChevronRight,
  mdiClose,
  mdiCompassOutline,
  mdiEmailOutline,
  mdiFileDocumentCheckOutline,
  mdiLoginVariant,
  mdiMenu,
  mdiScaleBalance
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useDisplay } from 'vuetify'

defineEmits<{ 'open-login': []; 'open-register': [] }>()

const { mobile } = useDisplay()
const menuOpen = ref(false)
const isSolid = ref(false)

const mainLinks = [
  {
    title: 'À propos',
    subtitle: "L'histoire de PhotoMap",
    icon: mdiCompassOutline,
    tone: 'primary',
    to: { name: RouteName.ABOUT }
  },
  {
    title: 'Contact',
    subtitle: 'Une question, une idée ?',
    icon: mdiEmailOutline,
    tone: 'sky',
    to: { name: RouteName.CONTACT }
  }
]

const legalLinks = [
  { title: 'Mentions légales', icon: mdiScaleBalance, to: { name: RouteName.MENTIONS_LEGALES } },
  { title: 'CGU', icon: mdiFileDocumentCheckOutline, to: { name: RouteName.CGU } }
]
// Pastille blanche une fois solide -> logo dans ses couleurs normales ; transparent sur la photo
// -> version claire (texte blanc), pour le contraste.
const logoTone = computed(() => (isSolid.value ? 'dark' : 'light'))

// La nav flotte transparente sur la couverture tant qu'on est en haut de page (comme la
// référence), puis devient une pastille blanche sticky dès qu'on scrolle en dessous — écoute
// `#main`, le vrai conteneur qui scrolle dans cette appli (`#app` lui-même ne scrolle jamais,
// cf. AppLayoutDefault.vue), pas `window`.
let mainEl: HTMLElement | null = null
const onScroll = () => {
  if (!mainEl) return
  isSolid.value = mainEl.scrollTop > 40
}

onMounted(() => {
  mainEl = document.getElementById('main')
  mainEl?.addEventListener('scroll', onScroll, { passive: true })
})

onBeforeUnmount(() => {
  mainEl?.removeEventListener('scroll', onScroll)
})

const scrollToTop = () => {
  mainEl?.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<style scoped>
/* Aucune hauteur : la nav flotte au-dessus de la couverture, qui commence ainsi tout en haut de la
   page (avant, la couverture remontait d'une valeur fixe sous la nav et laissait une fine bande du
   fond de page quand les deux hauteurs ne correspondaient pas). */
.landing-nav-wrapper {
  position: sticky;
  top: 0;
  z-index: 20;
  height: 0;
  padding: 0 24px;
}

.landing-nav {
  position: relative;
  top: 20px;
  max-width: 1300px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px 8px 16px;
  border-radius: var(--pm-radius-pill);
  transition:
    top 0.25s ease,
    background 0.25s ease,
    box-shadow 0.25s ease;
}

/* Remonte une fois solide (bas de la pastille à 70 px) : laisse la place aux onglets des chapitres
   collés juste en dessous (LandingPage.vue, `.landing-phase-tabs-wrapper`, top 82 px). */
.landing-nav--solid {
  top: 10px;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  backdrop-filter: blur(8px);
  box-shadow: var(--pm-shadow-md);
}

.landing-nav__logo {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.landing-nav__link {
  color: white !important;
}

/* Pastille toujours blanche une fois solide (y compris en mode sombre) : texte et icône en encre
   fixe, pas en couleur du thème (qui devient claire en mode sombre → blanc sur blanc). */
.landing-nav--solid .landing-nav__link {
  color: rgb(var(--v-theme-pmInk)) !important;
}

.landing-nav--solid .landing-nav__burger {
  border-color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  color: rgb(var(--v-theme-pmInk));
  box-shadow: none;
}

.landing-nav--solid .landing-nav__burger:hover {
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
}

/* ---------- Menu déroulant ---------- */
.landing-menu {
  width: 290px;
  max-width: calc(100vw - 32px);
  padding: 8px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: var(--pm-shadow-lg);
  color: rgb(var(--v-theme-on-surface));
}

.landing-menu__cta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 6px 6px 12px;
  margin-bottom: 6px;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.landing-menu__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: var(--pm-radius-md);
  color: inherit;
  text-decoration: none;
  transition: background 0.15s ease;
}

.landing-menu__row:hover,
.landing-menu__row:focus-visible {
  outline: none;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.landing-menu__icon {
  display: inline-grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
}

.landing-menu__icon--primary {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.landing-menu__icon--sky {
  background: rgba(var(--v-theme-pmSky), var(--pm-alpha-12));
  color: rgb(var(--v-theme-pmSky));
}

.landing-menu__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.landing-menu__title {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.landing-menu__subtitle {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.landing-menu__chevron {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
  transition: translate 0.15s ease;
}

.landing-menu__row:hover .landing-menu__chevron {
  translate: 3px 0;
  color: rgb(var(--v-theme-primaryText));
}

.landing-menu__legal {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
  padding: 8px 4px 2px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.landing-menu__legal-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  text-decoration: none;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.landing-menu__legal-link:hover,
.landing-menu__legal-link:focus-visible {
  outline: none;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgb(var(--v-theme-on-surface));
}
</style>
