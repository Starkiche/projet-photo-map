<template>
  <div class="address-list-panel">
    <div class="d-flex align-start justify-space-between mb-1">
      <BaseTypography :text="list.title" :variant="ITypographyVariant.h2" class="font-weight-bold" />
      <v-btn v-if="list.isOwner" :icon="mdiTrashCanOutline" variant="text" size="small" color="error" title="Supprimer la liste" @click="$emit('delete-list')" />
    </div>

    <div class="d-flex align-center ga-2 mb-2">
      <v-chip size="small" :color="list.contributionScope === 'everyone' ? 'primary' : 'secondary'" variant="outlined">
        {{ list.contributionScope === 'everyone' ? 'Ouverte à tous' : 'Abonnés uniquement' }}
      </v-chip>
      <div class="d-flex align-center ga-1 cursor-pointer" @click="goToCreatorProfile()">
        <BaseTypography :text="`par ${creatorName}`" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
      </div>
    </div>

    <div class="d-flex align-start ga-2 mb-3">
      <BaseTypography
        v-if="list.description"
        :text="list.description"
        :variant="ITypographyVariant.body2"
        class="text-medium-emphasis flex-grow-1"
      />
      <BaseTypography
        v-else-if="list.isOwner"
        text="Ajouter une description"
        :variant="ITypographyVariant.body2"
        class="text-medium-emphasis font-italic flex-grow-1 cursor-pointer"
        @click="onEditDescription()"
      />
      <v-btn
        v-if="list.isOwner && list.description"
        :icon="mdiPencilOutline"
        variant="text"
        size="x-small"
        title="Modifier la description"
        @click="onEditDescription()"
      />
    </div>

    <div class="mb-3">
      <LikeButton target-type="list" :target-id="list.id" />
    </div>

    <BaseBtnPrimary
      v-if="list.canContribute"
      variant="outlined"
      :prepend-icon="mdiPlus"
      text="Ajouter des adresses depuis mon répertoire"
      class="mb-4"
      @click="$emit('add-addresses')"
    />

    <v-divider class="mb-3" />

    <div v-if="items.length === 0" class="text-center py-6">
      <BaseTypography text="Aucune adresse dans cette liste pour l'instant" :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
    </div>

    <div v-else class="d-flex flex-column ga-2">
      <AddressListItemRow
        v-for="item in items"
        :key="item.itemId"
        :item="item"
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
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import type { IAddressListDetail } from '@/views/addressListsPage/interfaces/IAddressList'
import type { IAddressListItem } from '@/views/addressListsPage/interfaces/IAddressListItem'
import { mdiPencilOutline, mdiPlus, mdiTrashCanOutline } from '@mdi/js'
import { computed } from 'vue'
import AddressListItemRow from './AddressListItemRow.vue'
import ModalEditAddressListDescription from './ModalEditAddressListDescription.vue'

const props = defineProps<{
  list: IAddressListDetail
  items: IAddressListItem[]
  hoveredAddressId: number | null
}>()

const emit = defineEmits<{
  hover: [id: number]
  leave: []
  open: [item: IAddressListItem]
  remove: [item: IAddressListItem]
  'delete-list': []
  'add-addresses': []
  'update-description': [description: string]
}>()

const authStore = useAuthStore()
const modalStore = useModalStore()
const creatorName = computed(() => props.list.creatorDisplayName || props.list.creatorUsername)

const goToCreatorProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.list.creatorUsername } })
}

const onEditDescription = () => {
  modalStore.open({
    component: ModalEditAddressListDescription,
    componentProps: {
      listId: props.list.id,
      initialDescription: props.list.description,
      onUpdated: (description: string) => {
        emit('update-description', description)
      }
    }
  })
}
</script>

<style scoped>
.address-list-panel {
  /* Le scroll est géré par le parent (.address-list-split__panel dans AddressListDetailPage.vue,
     qui porte le max-height) — un deuxième overflow-y ici créerait une barre de scroll imbriquée
     inutile. */
  padding-right: 4px;
}
</style>
