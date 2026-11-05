<template>
  <div class="landing-nav-wrapper">
    <div class="landing-nav" :class="{ 'landing-nav--solid': isSolid }">
      <div class="landing-nav__logo" @click="scrollToTop">
        <img
          :src="logoImage"
          alt="PhotoMap"
          class="landing-nav__logo-img"
          :class="{ 'landing-nav__logo-img--solid': isSolid }"
        />
      </div>

      <div class="d-flex align-center ga-2">
        <template v-if="!mobile">
          <BaseBtnPrimary
            text="Se connecter"
            variant="text"
            size="small"
            class="landing-nav__link"
            @click="$emit('open-login')"
          />
          <BaseBtnPrimary text="S'inscrire" variant="flat" size="small" @click="$emit('open-register')" />
        </template>

        <v-menu location="bottom end" offset="8">
          <template #activator="{ props: menuProps }">
            <button type="button" class="landing-nav__burger" aria-label="Menu" v-bind="menuProps">
              <v-icon :icon="mdiMenu" size="22" />
            </button>
          </template>

          <v-card rounded="lg" class="landing-nav__menu" elevation="8">
            <template v-if="mobile">
              <v-list-item :prepend-icon="mdiLoginVariant" title="Se connecter" @click="$emit('open-login')" />
              <v-list-item :prepend-icon="mdiAccountPlusOutline" title="S'inscrire" @click="$emit('open-register')" />
              <v-divider class="my-1" />
            </template>
            <v-list-item :prepend-icon="mdiCompassOutline" title="À propos" :to="{ name: RouteName.ABOUT }" />
            <v-list-item :prepend-icon="mdiEmailOutline" title="Contact" :to="{ name: RouteName.CONTACT }" />
            <v-list-item
              :prepend-icon="mdiScaleBalance"
              title="Mentions légales"
              :to="{ name: RouteName.MENTIONS_LEGALES }"
            />
            <v-list-item
              :prepend-icon="mdiScaleBalance"
              title="Conditions d'utilisation"
              :to="{ name: RouteName.CGU }"
            />
          </v-card>
        </v-menu>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import logoNameDarkImage from '@/assets/images/app_logo/logo_name_dark.png'
import logoNameLightImage from '@/assets/images/app_logo/logo_name.png'
import RouteName from '@/router/RouteName'
import {
  mdiAccountPlusOutline,
  mdiCompassOutline,
  mdiEmailOutline,
  mdiLoginVariant,
  mdiMenu,
  mdiScaleBalance
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

defineEmits<{ 'open-login': []; 'open-register': [] }>()

const { mobile } = useDisplay()
const isSolid = ref(false)
// Pastille blanche une fois solide -> logo texte noir ; transparent sur la photo -> variante
// texte blanc (même png que la navbar app en mode sombre, réutilisée ici pour son contraste).
const logoImage = computed(() => (isSolid.value ? logoNameLightImage : logoNameDarkImage))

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
.landing-nav-wrapper {
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 20px 24px 0;
}

.landing-nav {
  max-width: 1300px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px 8px 16px;
  border-radius: var(--pm-radius-pill);
  transition:
    background 0.25s ease,
    box-shadow 0.25s ease;
}

.landing-nav--solid {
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

.landing-nav__logo-img {
  /* Transparente sur la photo (texte blanc) : le fichier a plus de marge interne que la version
     texte noir, donc une hauteur un peu plus grande pour un rendu visuel équivalent. */
  height: 30px;
  width: auto;
  object-fit: contain;
}

.landing-nav__logo-img--solid {
  height: 27px;
}

.landing-nav__link {
  color: white !important;
}

.landing-nav--solid .landing-nav__link {
  color: rgb(var(--v-theme-black900)) !important;
}

.landing-nav__burger {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  color: white;
  transition:
    background 0.25s ease,
    color 0.25s ease;
}

.landing-nav--solid .landing-nav__burger {
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  color: rgb(var(--v-theme-black900));
}

.landing-nav__menu {
  min-width: 220px;
  padding: 6px;
}
</style>
