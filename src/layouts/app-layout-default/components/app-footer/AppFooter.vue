<template>
  <!-- Pied de page (PC uniquement) : une seule ligne fine, petit logo et liens côte à côte. -->
  <v-footer id="footer" class="border-t border-opacity-30">
    <div class="footer-row">
      <img :src="logoImage" class="footer-logo" alt="photo-map-logo" />
      <router-link :to="{ name: RouteName.ABOUT }" class="footer-link">À propos</router-link>
      <router-link :to="{ name: RouteName.CONTACT }" class="footer-link">Contact</router-link>
      <router-link :to="{ name: RouteName.MENTIONS_LEGALES }" class="footer-link">Mentions légales</router-link>
      <router-link :to="{ name: RouteName.CGU }" class="footer-link">CGU</router-link>
    </div>
  </v-footer>
</template>

<script lang="ts" setup>
import logoImage from '@/assets/images/app_logo/logo.png'
import RouteName from '@/router/RouteName'
</script>

<style scoped>
#footer {
  background-color: rgb(var(--v-theme-white));
  height: 72px !important;
  max-height: 72px !important;
  min-height: 0;
  /* #main est une colonne flex de hauteur bornée : sans ça, sur une page plus haute que l'écran, le
     pied de page était écrasé (logo et liens débordant à moitié dehors) au lieu de défiler */
  flex-shrink: 0;
  padding: 0 16px;
  justify-content: center;
}

.footer-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.footer-logo {
  height: 32px;
  width: auto;
}

.footer-link {
  color: rgb(var(--v-theme-black500));
  font-size: 0.75rem;
  text-decoration: none;
}

.footer-link:hover {
  text-decoration: underline;
}
</style>
