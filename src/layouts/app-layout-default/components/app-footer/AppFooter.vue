<template>
  <!-- <AppFooterPagination /> -->
  <v-footer id="footer" class="text-center d-flex flex-column border-t border-opacity-30">
    <v-row class="d-flex justify-center align-center w-100">
      <v-col>
        <BaseTypography
          :variant="ITypographyVariant.h2"
          class="font-weight-semiBold"
          text="Photo Map 2026"
          text-color="dark800"
        />
        <BaseTypography
          :variant="ITypographyVariant.h4"
          :text="$t('AppLayoutDefault.footer.copyright', { date: new Date().getFullYear() })"
          class="font-weight-semiBold"
          text-color="dark800"
        />
      </v-col>
      <v-col>
        <img :src="logoImage" class="justify-center" id="nav_home_logo" height="100px" alt="photo-map-logo" />
      </v-col>
      <v-col class="d-flex flex-column">
        <BaseBtnLink
          variant="text"
          :prepend-icon="mdiFileChartCheckOutline"
          color="dark800"
          text="Conditions générales d'utilisation"
        />
        <BaseBtnLink
          variant="text"
          :prepend-icon="mdiCookieOutline"
          color="dark800"
          @click="authStore.reset()"
          text="Gestion des cookies"
        />
      </v-col>
    </v-row>
  </v-footer>
</template>

<script lang="ts" setup>
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useAuthStore } from '@/stores/authStore'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiCookieOutline, mdiFileChartCheckOutline } from '@mdi/js'
import logoImage from '@/assets/images/logophotomapcolored.png'

const authStore = useAuthStore()
</script>

<style scoped>
#footer {
  background-color: rgb(var(--v-theme-black100));
  height: 150px !important;
  max-height: 150px !important;
}
</style>
