<template>
  <v-footer id="footer" class="text-center d-flex flex-column border-t border-opacity-30">
    <v-row class="d-flex justify-center align-center w-100">
      <v-col />
      <v-col>
        <img :src="logoImage" class="justify-center" id="nav_home_logo" height="100px" alt="photo-map-logo" />
      </v-col>
      <v-col class="d-flex justify-center align-center">
        <BaseBtnIcon :icon="mdiEmail" href="mailto:photomapdev@proton.me" class="mx-2" />
        <BaseBtnIcon :icon="mdiPoundBoxOutline" href="https://mapstr.com" target="_blank" class="mx-2" />
        <BaseBtnIcon :icon="mdiInstagram" href="https://www.instagram.com/" target="_blank" class="mx-2" />
      </v-col>
    </v-row>
    <div class="d-flex justify-center ga-4 footer-links">
      <router-link :to="{ name: RouteName.CONTACT }" class="footer-link">Contact</router-link>
      <router-link :to="{ name: RouteName.MENTIONS_LEGALES }" class="footer-link">Mentions légales</router-link>
    </div>
  </v-footer>
</template>

<script lang="ts" setup>
import logoImage from '@/assets/images/logophotomapcolored.png'
import RouteName from '@/router/RouteName'
import { mdiEmail, mdiInstagram, mdiPoundBoxOutline } from '@mdi/js'
</script>

<style scoped>
#footer {
  background-color: rgb(var(--v-theme-white));
  height: 180px !important;
  max-height: 180px !important;
}

.footer-links {
  padding-bottom: 12px;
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
