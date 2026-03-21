<template>
  <v-footer id="footer" class="text-center d-flex flex-column border-t border-opacity-30">
    <v-row class="d-flex justify-center align-center w-100">
      <v-col cols="12" class="text-center text-caption text-grey">{{ name }}</v-col>
    </v-row>
    <v-row class="d-flex justify-center align-center w-100">
      <v-col />
      <v-col>
        <img :src="logoImage" class="justify-center" id="nav_home_logo" height="100px" alt="photo-map-logo" />
      </v-col>
      <v-col class="d-flex flex-column" />
    </v-row>
  </v-footer>
</template>

<script lang="ts" setup>
import logoImage from '@/assets/images/logophotomapcolored.png';
import { useDisplay } from 'vuetify'

const { name } = useDisplay()
</script>

<style scoped>
#footer {
  background-color: rgb(var(--v-theme-white));
  height: 150px !important;
  max-height: 150px !important;
}
</style>
