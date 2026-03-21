<template>
  <div>
    <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
      <v-avatar class="border border-primary border-opacity-100" :icon="mdiSilverwareForkKnife" size="36" />
    </v-divider>
    <div class="text-center mb-6">
      <BaseTypography
        class="text-black300 font-weight-bold my-3"
        text="Tu cherches une bonne adresse pour visiter, bien manger, boire un coup dans un cadre sympa ou prendre un café ?"
        :variant="ITypographyVariant.h3"
      />
      <BaseTypography
        class="text-black500"
        text="Mes meilleures adresses sont ici :"
        :variant="ITypographyVariant.body1"
      />
    </div>
    <img
      src="@/assets/images/map-adresses-short.png"
      alt="Carte des adresses"
      class="map-adresses-img mt-4"
      @click="goToAdressesMap()"
    />
    <v-row class="mt-4" no-gutters>
      <v-col
        v-for="(src, i) in mainAdresseImgs"
        :key="i"
        cols="12"
        md="6"
        :class="i % 2 === 0 ? 'pr-md-2' : 'pl-md-2'"
      >
        <img
          :src="src"
          :alt="`Exemple adresse ${i + 1}`"
          class="adresse-example-img my-2"
          :class="i % 2 === 0 ? 'img-align-end' : 'img-align-start'"
        />
      </v-col>
    </v-row>
    <div style="position: relative">
      <v-row no-gutters>
        <v-col
          v-for="(src, i) in previewAdresseImgs"
          :key="i"
          cols="12"
          md="6"
          :class="i % 2 === 0 ? 'pr-md-2' : 'pl-md-2'"
        >
          <img
            :src="src"
            :alt="`Exemple adresse ${i + (sm ? 2 : 3)}`"
            class="adresse-example-img my-2"
            :class="i % 2 === 0 ? 'img-align-end' : 'img-align-start'"
          />
        </v-col>
      </v-row>
      <div class="preview-gradient" />
      <div
        style="
          position: absolute;
          top: 50%;
          left: 0;
          right: 0;
          transform: translateY(-50%);
          display: flex;
          justify-content: center;
          z-index: 1;
        "
      >
        <BaseBtnPrimary text="Voir toutes les bonnes adresses" :append-icon="mdiPlus" @click="goToAdresses()" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import adresseExample1 from '@/assets/images/adresse-example-1.png'
import adresseExample2 from '@/assets/images/adresse-example-2.png'
import adresseExample3 from '@/assets/images/adresse-example-3.png'
import adresseExample4 from '@/assets/images/adresse-example-4.png'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { mdiPlus, mdiSilverwareForkKnife } from '@mdi/js'
import { computed } from 'vue'
import { useDisplay } from 'vuetify'

const { sm, mobile } = useDisplay()

const adresseExampleImgs = [adresseExample1, adresseExample2, adresseExample3, adresseExample4]

const mainAdresseImgs = computed(() => adresseExampleImgs.slice(0, mobile.value ? 1 : sm.value ? 1 : 2))
const previewAdresseImgs = computed(() =>
  adresseExampleImgs.slice(mobile.value ? 1 : sm.value ? 1 : 2, mobile.value ? 2 : sm.value ? 2 : 4)
)

const goToAdresses = () => {
  router.push({ name: RouteName.ADRESSES })
}

const goToAdressesMap = () => {
  sessionStorage.setItem('adresses-view', 'carte')
  router.push({ name: RouteName.ADRESSES })
}
</script>

<style>
.map-adresses-img {
  display: block;
  width: 100%;
  max-width: 600px;
  border-radius: 8px;
  cursor: pointer;
  transition: opacity 0.2s ease;
  margin: 0 auto;
}

.map-adresses-img:hover {
  opacity: 0.85;
}

.adresse-example-img {
  display: block;
  width: 100%;
  max-width: 600px;
  border-radius: 8px;
  transition: opacity 0.2s ease;
}

.img-align-end {
  margin-left: auto;
  margin-right: 0;
}

.img-align-start {
  margin-left: 0;
  margin-right: auto;
}

@media (max-width: 959px) {
  .img-align-end,
  .img-align-start {
    margin-left: auto;
    margin-right: auto;
  }
}

.adresse-example-img:hover {
  opacity: 0.85;
}
</style>
