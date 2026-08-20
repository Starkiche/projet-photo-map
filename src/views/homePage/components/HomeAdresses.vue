<template>
  <div>
    <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
      <v-avatar class="border border-primary border-opacity-100" :icon="mdiSilverwareForkKnife" size="36" />
    </v-divider>

    <EmptyState
      v-if="addressCount === 0"
      :icon="mdiMapMarkerOffOutline"
      title="Aucune adresse pour l'instant"
      :subtitle="isOwnProfile ? 'Ajoutez vos restaurants, lieux et adresses préférés pour les partager.' : undefined"
      :cta-text="isOwnProfile ? 'Ajouter une adresse' : undefined"
      :cta-icon="mdiPlus"
      @cta-click="openAddAdresseModal"
    />

    <template v-else>
      <div class="text-center my-6">
        <BaseTypography class="text-black500" text="Mes meilleures adresses :" :variant="ITypographyVariant.body1" />
      </div>
      <img
        src="@/assets/images/map-adresses-short.png"
        alt="Carte des adresses"
        class="map-adresses-img mt-4"
        @click="goToAdressesMap()"
      />

      <div class="text-center my-6">
        <BaseBtnPrimary text="Voir toutes mes bonnes adresses" :append-icon="mdiPlus" @click="goToAdresses()" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@/components/app/EmptyState.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { mdiMapMarkerOffOutline, mdiPlus, mdiSilverwareForkKnife } from '@mdi/js'
import ModalAddAdresse from '../../adressesPage/components/ModalAddAdresse.vue'

const { username, isOwnProfile, addressCount } = defineProps<{
  username: string
  isOwnProfile: boolean
  addressCount?: number
}>()

const modalStore = useModalStore()

const goToAdresses = () => {
  router.push({ name: RouteName.ADRESSES, params: { username } })
}

const goToAdressesMap = () => {
  sessionStorage.setItem('adresses-view', 'carte')
  router.push({ name: RouteName.ADRESSES, params: { username } })
}

const openAddAdresseModal = () => {
  if (!isOwnProfile) return
  modalStore.open({ component: ModalAddAdresse })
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
