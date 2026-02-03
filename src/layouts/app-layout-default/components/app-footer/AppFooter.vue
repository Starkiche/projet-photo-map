<template>
  <!-- <AppFooterPagination /> -->
  <v-footer
    id="footer"
    class="text-center d-flex flex-column border-t border-lightBorder border-opacity-100"
    :class="isHome ? 'bg-mainBg' : 'bg-white'"
  >
    <v-row class="mt-1 pb-7 border-b border-lightBorder w-100">
      <v-col cols="12" class="d-flex justify-center py-0 ga-2">
        <BaseBtnIcon
          :icon="mdiLinkedin"
          href="https://www.linkedin.com/company/locam"
          target="_blank"
          density="compact"
        />
        <BaseBtnIcon
          :icon="mdiYoutube"
          href="https://www.youtube.com/channel/UCuQxWwczMLfkzwoPqlUB_hA"
          target="_blank"
          density="compact"
        />
      </v-col>
    </v-row>

    <v-row class="d-flex w-100 mt-7 border-b border-lightBorder">
      <v-col cols="12" sm="4" lg="2" md="3" class="d-flex flex-column align-start text-left order-2 order-md-1">
        <BaseTypography
          :variant="ITypographyVariant.body1"
          class="text-black300 mt-2 text-uppercase font-weight-semiBold ms-4 mb-2"
          :text="$t('AppLayoutDefault.footer.columnOne.title')"
        />
        <BaseBtnLink
          :text="$t('AppLayoutDefault.footer.columnOne.CreditAndLegalInfo')"
          href="https://www.locam.fr/mentions-legales/"
          target="_blank"
        />
        <BaseBtnLink
          :text="$t('AppLayoutDefault.footer.columnOne.CGU')"
          href="/CGU_BOARD_Partenaire.pdf"
          target="_blank"
        />
      </v-col>

      <v-col
        cols="12"
        sm="4"
        md="2"
        class="text-right d-flex align-sm-end align-center text-sm-left text-center flex-column order-1 order-md-4"
      >
        <v-img width="33%" max-height="4rem" :src="logoGreyCA" />
      </v-col>
    </v-row>

    <v-row class="pt-4 pb-5">
      <BaseTypography
        :variant="ITypographyVariant.body1"
        :text="$t('AppLayoutDefault.footer.copyright', { date: new Date().getFullYear() })"
        class="text-black400"
      />
    </v-row>
  </v-footer>
</template>

<script lang="ts" setup>
import logoGreyCA from '@/assets/images/logo-grey-ca.svg'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import RouteName from '@/router/RouteName'
import { mdiLinkedin, mdiYoutube } from '@mdi/js'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const isHome = computed(() => {
  return route.name === RouteName.HOME
})
</script>
