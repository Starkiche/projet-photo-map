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
        <BaseTypography
          class="text-black500"
          :class="{ 'font-italic': !topAddresses.length }"
          :text="topAddressesLabel"
          :variant="ITypographyVariant.body1"
        />
      </div>

      <div v-if="topAddresses.length" class="top-addresses-grid">
        <HomeTopAddressCard
          v-for="adresse in topAddresses"
          :key="adresse.id"
          :adresse="adresse"
          @click="selectedAdresse = adresse"
        />
      </div>

      <div class="text-center my-6">
        <BaseBtnPrimary text="Voir toutes mes bonnes adresses" :append-icon="mdiPlus" @click="goToAdresses()" />
      </div>
    </template>

    <AdresseCardSidebar :adresse="selectedAdresse" :is-own-profile="isOwnProfile" @close="selectedAdresse = null" />
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@/components/app/EmptyState.vue'
import HomeTopAddressCard from './HomeTopAddressCard.vue'
import AdresseCardSidebar from '../../adressesPage/components/AdresseCardSidebar.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { useGetAdressesList } from '@/composables/adresses/useGetAdressesList'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiMapMarkerOffOutline, mdiPlus, mdiSilverwareForkKnife } from '@mdi/js'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import ModalAddAdresse from '../../adressesPage/components/ModalAddAdresse.vue'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'

const { username, isOwnProfile, addressCount } = defineProps<{
  username: string
  isOwnProfile: boolean
  addressCount?: number
}>()

const modalStore = useModalStore()
const { getAdressesList } = useGetAdressesList()

const topAddresses = ref<IAdresse[]>([])
const selectedAdresse = ref<IAdresse | null>(null)

const topAddressesLabel = computed(() => {
  const count = topAddresses.value.length
  if (count === 0) return 'Affichez ici jusqu\'à 6 de vos adresses préférées depuis la page de vos adresses en cliquant sur "Ajouter comme top adresse"'
  if (count === 1) return 'Mon adresse préférée'
  return `Mes ${count} adresses préférées`
})

const loadTopAddresses = async () => {
  if (!addressCount) {
    topAddresses.value = []
    return
  }
  const all = await getAdressesList(username).catch(() => [])
  topAddresses.value = all.filter((a) => a.isTopAddress)
}

onMounted(loadTopAddresses)
watch(() => [username, addressCount], loadTopAddresses)

// Le toggle "top adresse" dans la sidebar (ouverte directement depuis cette section) émet cet
// événement à la mise à jour — on rafraîchit la grille de cartes en conséquence.
bus.on(EventBusName.TRIGGER_RELOAD_ADRESSES, loadTopAddresses)
onUnmounted(() => bus.off(EventBusName.TRIGGER_RELOAD_ADRESSES, loadTopAddresses))

const goToAdresses = () => {
  router.push({ name: RouteName.ADRESSES, params: { username } })
}

const openAddAdresseModal = () => {
  if (!isOwnProfile) return
  modalStore.open({ component: ModalAddAdresse })
}
</script>

<style>
/* flex-wrap (pas grid) : chaque ligne se centre indépendamment sur X, y compris une dernière
   ligne incomplète (1, 2, 4 ou 5 adresses) — avec grid, seul l'ensemble de la grille se centre,
   pas chaque ligne prise séparément. Largeur de carte fixe + max-width du conteneur calée sur
   exactement 3 cartes : le nombre de cartes par ligne s'adapte ensuite tout seul en dessous
   (2 puis 1 par ligne) au fur et à mesure que l'écran rétrécit, sans media query nécessaire. */
.top-addresses-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
  /* 692px pour 3 cartes (3×220 + 2×16 de gap) + 2×20px de padding horizontal, compté dans les
     700px à cause de box-sizing: border-box (reset global) — sans ce +40px, le padding mangeait
     sur la largeur dispo et une 3e carte ne tenait plus sur la première ligne. */
  max-width: 740px;
  margin: 0 auto;
  padding: 0 20px 8px;
}
</style>
