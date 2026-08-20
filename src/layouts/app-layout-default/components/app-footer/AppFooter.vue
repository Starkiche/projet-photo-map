<template>
  <v-footer id="footer" class="text-center d-flex flex-column border-t border-opacity-30">
    <v-row class="d-flex justify-center align-center w-100">
      <v-col />
      <v-col>
        <img :src="logoImage" class="justify-center" id="nav_home_logo" height="100px" alt="photo-map-logo" />
      </v-col>
      <v-col class="d-flex justify-center align-center">
        <BaseBtnIcon :icon="mdiEmail" href="mailto:photoMap@gmail.com" class="mx-2" />
        <BaseBtnIcon :icon="mdiPoundBoxOutline" href="https://mapstr.com" target="_blank" class="mx-2" />
        <BaseBtnIcon :icon="mdiInstagram" href="https://www.instagram.com/" target="_blank" class="mx-2" />
      </v-col>
    </v-row>
  </v-footer>
</template>

<script lang="ts" setup>
import logoImage from '@/assets/images/logophotomapcolored.png'
import { mdiEmail, mdiInstagram, mdiPoundBoxOutline } from '@mdi/js'
</script>

<style scoped>
#footer {
  background-color: rgb(var(--v-theme-white));
  height: 150px !important;
  max-height: 150px !important;
}
</style>
