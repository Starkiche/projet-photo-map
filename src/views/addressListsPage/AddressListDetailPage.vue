<template>
  <div class="address-list-detail-page px-5 py-6">
    <PmBtn variant="text" :icon="mdiArrowLeft" text="Retour aux adresses" class="mb-4" @click="goBackToExplore()" />

    <!-- Chargement : bandeau et cartes squelettes. -->
    <div v-if="isLoading && !list" class="d-flex flex-column ga-4">
      <SkeletonBlock height="300px" radius="24px" />
      <div class="address-list-split">
        <div class="address-list-split__panel d-flex flex-column ga-3">
          <SkeletonBlock v-for="n in 4" :key="n" height="104px" radius="16px" />
        </div>
        <div class="address-list-split__map">
          <SkeletonBlock :height="`${mapHeight}px`" radius="16px" />
        </div>
      </div>
    </div>

    <div v-else-if="!list" class="text-center py-12">
      <BaseTypography text="Liste introuvable" :variant="ITypographyVariant.h3" class="text-medium-emphasis" />
    </div>

    <template v-else>
    <AddressListHero
      :list="list"
      :items="items"
      class="mb-6"
      @delete-list="onDeleteList"
      @add-addresses="onAddAddresses"
      @edit-description="onEditDescription"
    />
    <div class="address-list-split">
      <div class="address-list-split__panel">
        <!-- hover / leave : événements du composant (mise en avant sur la carte), émis aussi au focus clavier. -->
        <!-- eslint-disable-next-line vuejs-accessibility/mouse-events-have-key-events -->
        <AddressListPanel
          :list="list"
          :items="items"
          :hovered-address-id="hoveredAddressId"
          @hover="hoveredAddressId = $event"
          @leave="hoveredAddressId = null"
          @open="openItem"
          @remove="onRemoveItem"
          @add-addresses="onAddAddresses"
        />
      </div>
      <div class="address-list-split__map">
        <div v-if="list.isOwner" class="d-flex justify-end mb-2">
          <PmBtn variant="outline" size="sm" :icon="mdiMagnifyPlusOutline" text="Enregistrer ce zoom par défaut" @click="onSaveZoom()" />
        </div>
        <AddressesMap
          ref="mapRef"
          :addresses="items.map((i) => i.address)"
          :hovered-address-id="hoveredAddressId"
          :height="mapHeight"
          :default-zoom="list.defaultZoom"
          numbered
          class="address-list-map"
          @marker-click="onMarkerClick"
        />
      </div>
    </div>
    </template>

    <AdresseCardSidebar :adresse="selectedAdresse" hide-map :is-own-profile="selectedIsOwnAddress" @close="selectedAdresse = null" />

    <!-- Uniquement sur mobile : sur PC, la carte "sticky" reste toujours visible à côté du panneau,
         un scroll de page significatif n'a lieu qu'en colonne unique (mobile). -->
    <ScrollToTopButton v-if="mobile" />
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import AddressesMap from '@/components/app/AddressesMap.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { useAddressListDetail } from '@/composables/addressLists/useAddressListDetail'
import { useRemoveAddressListItem } from '@/composables/addressLists/useRemoveAddressListItem'
import { useUpdateAddressListZoom } from '@/composables/addressLists/useUpdateAddressListZoom'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import AdresseCardSidebar from '@/views/adressesPage/components/AdresseCardSidebar.vue'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import type { IAddressListItem } from '@/views/addressListsPage/interfaces/IAddressListItem'
import ModalAddAddressesToList from './components/ModalAddAddressesToList.vue'
import ModalDeleteAddressList from './components/ModalDeleteAddressList.vue'
import AddressListHero from './components/AddressListHero.vue'
import AddressListPanel from './components/AddressListPanel.vue'
import ModalEditAddressListDescription from './components/ModalEditAddressListDescription.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import { mdiArrowLeft, mdiMagnifyPlusOutline } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{ id: string }>()

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const modalStore = useModalStore()
const { mobile } = useDisplay()

const listId = computed(() => parseInt(props.id))
const { isLoading, list, items, load } = useAddressListDetail()
const { removeAddressListItem } = useRemoveAddressListItem()
const { updateDefaultZoom } = useUpdateAddressListZoom()

const hoveredAddressId = ref<number | null>(null)
const selectedAdresse = ref<IAdresse | null>(null)
const selectedIsOwnAddress = ref(false)
const mapRef = ref<InstanceType<typeof AddressesMap> | null>(null)

// Le panneau à gauche scrolle sur sa propre hauteur, la carte à droite reste "sticky" — même
// hauteur visible pour les deux quel que soit le nombre d'adresses. Fixe plutôt que 100vh : sur
// mobile la carte passerait au-dessus de tout l'écran, réduite pour rester raisonnable.
const mapHeight = computed(() => (mobile.value ? 320 : 640))

const goBackToExplore = () => {
  router.push({ name: RouteName.EXPLORE, query: { tab: 'addressLists' } })
}

// `AdresseCardSidebar.vue` a besoin de savoir si LE VISITEUR COURANT possède cette adresse
// précise pour afficher ou non les actions de gestion (modifier/supprimer/top adresse) — contexte
// par item ici (chaque adresse d'une liste peut avoir été ajoutée par quelqu'un de différent),
// contrairement à AdressesPage.vue où un seul propriétaire vaut pour toute la page.
const openItem = (item: IAddressListItem) => {
  selectedAdresse.value = item.address
  selectedIsOwnAddress.value = item.addedByUsername === authStore.currentUsername
}

const onMarkerClick = (addressId: number) => {
  const item = items.value.find((i) => i.address.id === addressId)
  if (item) openItem(item)
}

const onEditDescription = () => {
  if (!list.value) return
  modalStore.open({
    component: ModalEditAddressListDescription,
    componentProps: {
      listId: list.value.id,
      initialDescription: list.value.description,
      onUpdated: (description: string) => {
        if (list.value) list.value.description = description
      }
    }
  })
}

// Le créateur zoome/dézoome la carte librement (molette, boutons +/-) jusqu'à la vue qu'il veut
// figer, puis clique ici pour la mémoriser comme zoom de départ pour tout le monde.
const onSaveZoom = async () => {
  const zoom = mapRef.value?.getCurrentZoom()
  if (zoom === null || zoom === undefined || !list.value) return
  const ok = await updateDefaultZoom(listId.value, zoom)
  if (ok) list.value.defaultZoom = zoom
}

const onRemoveItem = async (item: IAddressListItem) => {
  const ok = await removeAddressListItem(listId.value, item.itemId)
  if (ok) {
    items.value = items.value.filter((i) => i.itemId !== item.itemId)
    if (list.value) list.value.itemCount = Math.max(0, list.value.itemCount - 1)
  }
}

const onDeleteList = () => {
  if (!list.value) return
  modalStore.open({
    component: ModalDeleteAddressList,
    componentProps: {
      listId: listId.value,
      onDeleted: () => router.push({ name: RouteName.EXPLORE, query: { tab: 'addressLists' } })
    }
  })
}

const onAddAddresses = () => {
  modalStore.open({
    component: ModalAddAddressesToList,
    componentProps: {
      listId: listId.value,
      existingItems: items.value,
      onAdded: () => load(listId.value)
    }
  })
}

onMounted(async () => {
  await load(listId.value)
  loaderStore.hide()
})
</script>

<style scoped>
.address-list-detail-page {
  max-width: 1400px;
  margin: 0 auto;
}

.address-list-split {
  display: flex;
  align-items: flex-start;
  gap: 32px;
}

.address-list-split__panel {
  flex: 0 1 45%;
  min-width: 320px;
  max-height: 80vh;
  /* Indispensable ici, pas seulement sur .address-list-panel (l'enfant) : "height: 100%" d'un enfant
     ne se résout jamais contre le "max-height" d'un parent (seul "height" explicite le permettrait),
     donc l'enfant grandissait librement avec son contenu — le débordement passé 80vh était rendu en
     dehors de la boîte plutôt que d'être scrollable, la liste semblait "coupée" au-delà des
     premières adresses. */
  overflow-y: auto;
}

.address-list-split__map {
  flex: 1 1 55%;
  min-width: 0;
  position: sticky;
  top: 24px;
}

.address-list-map {
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  box-shadow: var(--pm-shadow-lg);
}

@media (max-width: 1023px) {
  .address-list-split {
    flex-direction: column;
  }

  .address-list-split__panel {
    max-height: none;
    width: 100%;
  }

  .address-list-split__map {
    position: static;
    width: 100%;
  }
}
</style>
