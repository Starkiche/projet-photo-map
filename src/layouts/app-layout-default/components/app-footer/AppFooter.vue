<template>
  <!-- <AppFooterPagination /> -->
  <v-footer
    id="footer"
    class="text-center d-flex flex-column border-t border-opacity-30"
    :style="{
      backgroundImage: `url(${appFooterBG})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    }"
  >
    <v-row class="d-flex justify-center align-center w-100">
      <v-col>
        <BaseTypography
          class="ml-10 font-weight-semiBold text-black800"
          text="Photo Map 2026"
          :variant="ITypographyVariant.h4"
        />
      </v-col>
      <v-col>
        <img
          src="@/assets/images/logophotomap.jpg"
          class="justify-center"
          id="nav_home_logo"
          height="150px"
          alt="photo-map-logo"
        />
      </v-col>
      <v-col>
        <BaseTypography
          class="mr-10 font-weight-semiBold text-black800"
          text="Conditions générales d'utilisation"
          :variant="ITypographyVariant.h4"
          style="text-decoration: underline"
        />
      </v-col>
    </v-row>

    <v-row>
      <BaseTypography
        :variant="ITypographyVariant.h4"
        :text="$t('AppLayoutDefault.footer.copyright', { date: new Date().getFullYear() })"
        class="font-weight-semiBold text-black800"
      />
    </v-row>
  </v-footer>
</template>

<script lang="ts" setup>
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import appFooterBG from '@/assets/images/appFooterBG.png'
</script>
