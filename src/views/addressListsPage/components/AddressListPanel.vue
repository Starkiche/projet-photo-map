<template>
  <div class="address-list-panel">
    <!-- Adresses d'une liste (détail, à côté de la carte) : cartes numérotées comme les pastilles de la
         carte. Titre, chiffres clés et actions de la liste : AddressListHero.vue, au-dessus. -->
    <div class="address-list-panel__label">Les adresses</div>

    <div v-if="items.length === 0" class="address-list-panel__empty">
      <v-icon :icon="mdiMapMarkerPlusOutline" size="32" />
      <span>Aucune adresse dans cette liste pour l'instant.</span>
      <PmBtn size="sm" v-if="list.canContribute" :icon="mdiPlus" text="Ajouter des adresses" @click="$emit('add-addresses')" />
    </div>

    <div v-else class="d-flex flex-column ga-3">
      <!-- hover / leave : événements du composant (mise en avant sur la carte), émis aussi au focus clavier. -->
      <!-- eslint-disable-next-line vuejs-accessibility/mouse-events-have-key-events -->
      <AddressListItemRow
        v-for="(item, index) in items"
        :key="item.itemId"
        :item="item"
        :number="index + 1"
        :can-remove="item.addedByUsername === authStore.currentUsername || list.isOwner"
        :is-hovered="item.address.id === hoveredAddressId"
        @hover="$emit('hover', item.address.id)"
        @leave="$emit('leave')"
        @open="$emit('open', item)"
        @remove="$emit('remove', item)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { useAuthStore } from '@/stores/authStore'
import type { IAddressListDetail } from '@/views/addressListsPage/interfaces/IAddressList'
import type { IAddressListItem } from '@/views/addressListsPage/interfaces/IAddressListItem'
import { mdiMapMarkerPlusOutline, mdiPlus } from '@mdi/js'
import AddressListItemRow from './AddressListItemRow.vue'

defineProps<{
  list: IAddressListDetail
  items: IAddressListItem[]
  hoveredAddressId: number | null
}>()

defineEmits<{
  hover: [id: number]
  leave: []
  open: [item: IAddressListItem]
  remove: [item: IAddressListItem]
  'add-addresses': []
}>()

const authStore = useAuthStore()
</script>

<style scoped>
.address-list-panel {
  /* Le scroll est géré par le parent (.address-list-split__panel dans AddressListDetailPage.vue,
     qui porte le max-height) — un deuxième overflow-y ici créerait une barre de scroll imbriquée
     inutile. Marge pour les numéros qui débordent des photos. */
  padding: 6px 6px 6px 8px;
}

.address-list-panel__label {
  margin: 0 2px 10px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.address-list-panel__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 32px 16px;
  border-radius: var(--pm-radius-lg);
  border: 1px dashed rgba(var(--v-border-color), 0.3);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  text-align: center;
  font-size: var(--pm-text-md);
}
</style>
