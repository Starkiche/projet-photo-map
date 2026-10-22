<template>
  <div>
    <div class="d-flex justify-center mb-4">
      <div style="width: min(500px, 100%)">
        <BaseInputTextFields
          v-model="searchInput"
          label="Rechercher une liste"
          placeholder="Titre de la liste..."
          :prepend-inner-icon="mdiMagnify"
          clearable
          rounded
        />
      </div>
    </div>

    <!-- Chargement : cartes squelettes (même gabarit que ExploreAddressListCard). -->
    <div v-if="isLoading && lists.length === 0" class="address-lists-grid">
      <div v-for="n in 6" :key="n" class="list-skeleton">
        <SkeletonBlock height="170px" radius="0" />
        <div class="list-skeleton__body">
          <SkeletonBlock width="45%" />
          <SkeletonBlock width="85%" />
          <SkeletonBlock width="60%" height="22px" radius="999px" />
        </div>
      </div>
    </div>

    <div v-else-if="lists.length === 0" class="text-center py-8">
      <BaseTypography
        :text="searchInput ? `Aucune liste ne correspond à « ${searchInput} »` : 'Aucune liste d\'adresses pour l\'instant'"
        :variant="ITypographyVariant.body1"
        class="text-medium-emphasis"
      />
    </div>

    <div v-else class="address-lists-grid">
      <ExploreAddressListCard v-for="list in lists" :key="list.id" :list="list" />
    </div>

    <div v-if="hasMore()" class="d-flex justify-center mt-6">
      <BaseBtnPrimary text="Charger plus" variant="outlined" :loading="isLoading" @click="loadMore()" />
    </div>

    <!-- Bouton flottant "Créer une liste" : même gabarit que ScrollToTopButton.vue (anneau + bouton
         circulaire élevé), en position basse — remplace l'ancien bouton centré en haut de page. -->
    <div class="add-list-fab-wrapper">
      <svg class="add-list-fab-ring" width="56" height="56" viewBox="0 0 56 56">
        <circle class="add-list-fab-ring__circle" cx="28" cy="28" r="26" fill="none" stroke-width="3" />
      </svg>
      <v-btn
        :icon="mdiPlus"
        class="add-list-fab"
        size="44"
        variant="elevated"
        color="primary"
        title="Créer une liste"
        @click="openCreateModal()"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useAddressListsBrowse } from '@/composables/addressLists/useAddressListsBrowse'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import ModalCreateAddressList from '@/views/addressListsPage/components/ModalCreateAddressList.vue'
import { mdiMagnify, mdiPlus } from '@mdi/js'
import { onMounted, ref, watch } from 'vue'
import ExploreAddressListCard from './ExploreAddressListCard.vue'

const { isLoading, lists, hasMore, load, search, loadMore } = useAddressListsBrowse()
const modalStore = useModalStore()

const searchInput = ref('')
let debounceTimeout: ReturnType<typeof setTimeout> | null = null

watch(searchInput, (value) => {
  if (debounceTimeout) clearTimeout(debounceTimeout)
  debounceTimeout = setTimeout(() => search(value.trim()), 300)
})

const openCreateModal = () => {
  modalStore.open({ component: ModalCreateAddressList })
}

onMounted(() => {
  load()
})
</script>

<style scoped>
.address-lists-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 18px;
}

.list-skeleton {
  overflow: hidden;
  border-radius: 20px;
  border: 1px solid rgba(var(--v-border-color), 0.1);
  background: rgb(var(--v-theme-surface));
}

.list-skeleton__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
}

/* 1er étage des boutons flottants (pas de ScrollToTopButton sur cet onglet) : juste au-dessus des
   barres fixes du bas (`--fab-bottom`, calculé par AppLayoutDefault.vue). */
.add-list-fab-wrapper {
  position: fixed !important;
  bottom: var(--fab-bottom, 24px);
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.add-list-fab-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.add-list-fab-ring__circle {
  stroke: rgba(128, 128, 128, 0.25);
}

.add-list-fab {
  position: absolute;
  top: 6px;
  left: 6px;
}

</style>
