<template>
  <v-dialog :model-value="!cookieStore.hasAnswered" persistent width="auto" scrim="rgba(0,0,0,0.5)">
    <v-card class="overflow-hidden">
      <v-card-title class="d-flex flex-column align-center">
        <BaseTypography
          class="font-weight-semiBold text-dark600 mb-5"
          text="Cookies"
          :variant="ITypographyVariant.h2"
        />
        <img src="@/assets/images/cookies-icon.jpg" height="80px" alt="Des cookies" />
      </v-card-title>

      <v-card-text class="pa-4 text-body-1">
        <div class="d-flex flex-row">
          <v-icon :icon="mdiCookieOutline"></v-icon>
          <BaseTypography
            class="font-weight-semiBold text-dark600 ml-2"
            text="Ce site utilise des cookies pour afficher Google Maps. Vous pouvez accepter ou refuser."
            :variant="ITypographyVariant.h4"
          />
        </div>
      </v-card-text>

      <v-card-actions class="border-t d-flex justify-end align-center pa-2">
        <BaseBtnPrimary class="my-2" text="Refuser" @click="refuseCookies()" />
        <BaseBtnPrimary class="ma-2" text="Accepter" @click="acceptCookies()" />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import useToast from '@/composables/utils/useToast'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useCookieStore } from '@/stores/cookieStore'
import { mdiCookieOutline } from '@mdi/js'

const cookieStore = useCookieStore()
const toast = useToast()

const acceptCookies = () => {
  cookieStore.accept()
  toast.displaySuccess({ message: 'Votre choix a bien été pris en compte !', hideCloseButton: true })
}
const refuseCookies = () => {
  cookieStore.refuse()
  toast.displaySuccess({ message: 'Votre choix a bien été pris en compte !', hideCloseButton: true })
}
</script>
