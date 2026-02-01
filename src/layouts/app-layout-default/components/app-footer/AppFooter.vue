<template>
  <AppFooterPagination />

  <v-footer
    id="footer"
    class="text-center d-flex flex-column border-t border-lightBorder border-opacity-100"
    :class="isHome ? 'bg-mainBg' : 'bg-white'"
  >
    <v-row class="mt-7 mb-2">
      <BaseTypography
        :variant="ITypographyVariant.body2"
        class="text-black400"
        :text="$t('AppLayoutDefault.footer.titleSocialNetwork')"
        :isHtml="true"
      />
    </v-row>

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
      <v-col
        cols="12"
        sm="4"
        md="2"
        class="d-flex flex-column align-sm-start align-center text-sm-left text-center offset-0 offset-sm-2 offset-md-0 offset-lg-1 order-0 order-md-0"
      >
        <v-img width="67%" max-height="4rem" :src="logoGroupeLocamSvg" />
        <BaseTypography
          :variant="ITypographyVariant.body2"
          class="text-black400 mt-2"
          :text="$t('AppLayoutDefault.footer.sloganLocam')"
        />
      </v-col>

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

      <v-col cols="12" sm="4" md="2" class="d-flex flex-column align-start text-left order-3 order-md-2">
        <BaseTypography
          :variant="ITypographyVariant.body1"
          class="text-black300 mt-2 text-uppercase font-weight-semiBold ms-4 mb-2"
          :text="$t('AppLayoutDefault.footer.columnTwo.title')"
        />
        <BaseBtnLink
          :text="$t('AppLayoutDefault.footer.columnTwo.TCLocam')"
          href="https://rct2.uat-boardpartenaire.fr/conditions_tarif_locam.pdf"
          target="_blank"
        />
        <BaseBtnLink
          :text="$t('AppLayoutDefault.footer.columnTwo.TCFinxo')"
          href="https://rct2.uat-boardpartenaire.fr/conditions_tarif_finxo.pdf"
          target="_blank"
        />
      </v-col>

      <v-col cols="12" sm="4" lg="2" md="3" class="d-flex flex-column align-start text-left order-4 order-md-3">
        <BaseTypography
          :variant="ITypographyVariant.body1"
          class="text-black300 mt-2 text-uppercase font-weight-semiBold ms-4 mb-2"
          :text="$t('AppLayoutDefault.footer.columnThree.title')"
        />
        <BaseBtnLink :text="$t('AppLayoutDefault.footer.columnThree.salesPitch')" @click="openPDF()" />
        <BaseBtnLink
          :text="$t('AppLayoutDefault.footer.columnThree.help')"
          href="https://boardpartenaire.crisp.help/fr/"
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
        <BaseTypography
          :variant="ITypographyVariant.body2"
          class="text-black400 mt-2 text-right"
          :text="$t('AppLayoutDefault.footer.sloganCA')"
        />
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
import logoGroupeLocamSvg from '@/assets/images/logo-groupe-locam.svg'
import useToast from '@/composables/utils/useToast'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { i18n } from '@/plugins/i18n'
import RouteName from '@/router/RouteName'
import { mdiLinkedin, mdiYoutube } from '@mdi/js'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppFooterPagination from './components/AppFooterPagination.vue'

const route = useRoute()

const isHome = computed(() => {
  return route.name === RouteName.HOME
})

const { displayError } = useToast()

const openPDF = async () => {
  const urls = ['/augmentaire_de_vente.pdf']

  for (const url of urls) {
    try {
      const response = await fetch(url, { method: 'HEAD', cache: 'no-store' })
      const contente = (response.headers.get('content-type') || '').toLowerCase()
      if (response.ok && contente.includes('pdf')) {
        window.open(url, '_blank')
        return
      }
    } catch {}
  }
  displayError({ message: i18n.global.t('AppLayoutDefault.footer.documentUnavailable') })
}
</script>
