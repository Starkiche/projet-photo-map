<template>
  <div ref="topEl">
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

    <!-- Tri (plus récentes par défaut). -->
    <div class="lists-sort" role="radiogroup" aria-label="Trier les listes">
      <PmChip :active="sort === option.value" :icon="option.icon" class="lists-sort__btn" v-for="option in SORT_OPTIONS" :key="option.value" @click="onSort(option.value)">{{ option.label }}</PmChip>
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

    <div v-else class="address-lists-grid" :class="{ 'address-lists-grid--loading': isLoading }">
      <ExploreAddressListCard v-for="list in lists" :key="list.id" :list="list" />
    </div>

    <ExplorePager :model-value="page" :total="total" :page-size="ADDRESS_LISTS_PAGE_SIZE" item-label="listes" @update:model-value="onPage" />

    <!-- Bouton flottant "Créer une liste" : même gabarit que ScrollToTopButton.vue (anneau + bouton
         circulaire élevé), en position basse — remplace l'ancien bouton centré en haut de page. -->
    <div class="add-list-fab-wrapper">
      <PmIconBtn :icon="mdiPlus" label="Créer une liste" size="xl" variant="solid" class="add-list-fab"
       
       
       
       
        @click="openCreateModal()" />
    </div>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ADDRESS_LISTS_PAGE_SIZE, useAddressListsBrowse } from '@/composables/addressLists/useAddressListsBrowse'
import type { IAddressListsSort } from '@/services/addressListsService'
import ExplorePager from './ExplorePager.vue'
import { scrollMainTo } from '@/views/explorePage/explorePagination'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import ModalCreateAddressList from '@/views/addressListsPage/components/ModalCreateAddressList.vue'
import { mdiClockOutline, mdiFormatListNumbered, mdiHeartOutline, mdiMagnify, mdiPlus, mdiUpdate } from '@mdi/js'
import { onMounted, ref, watch } from 'vue'
import ExploreAddressListCard from './ExploreAddressListCard.vue'

const { isLoading, lists, total, page, sort, load, search, setSort, goToPage } = useAddressListsBrowse()

const SORT_OPTIONS: { value: IAddressListsSort; label: string; icon: string }[] = [
  { value: 'recent', label: 'Plus récentes', icon: mdiClockOutline },
  { value: 'likes', label: 'Plus likées', icon: mdiHeartOutline },
  { value: 'items', label: 'Plus fournies', icon: mdiFormatListNumbered },
  { value: 'active', label: 'Récemment enrichies', icon: mdiUpdate }
]

// Changement de page : retour en haut de la liste.
const topEl = ref<HTMLElement | null>(null)
const onPage = async (value: number) => {
  scrollMainTo(topEl.value)
  await goToPage(value)
}
const onSort = (value: IAddressListsSort) => void setSort(value)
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
.lists-sort {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin: 0 0 20px;
}

/* Page suivante en cours de chargement : la page affichée s'estompe. */
.address-lists-grid--loading {
  opacity: var(--pm-alpha-50);
  transition: opacity 0.2s ease;
}

.address-lists-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 18px;
}

.list-skeleton {
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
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

.add-list-fab {
  position: absolute;
  top: 2px;
  left: 2px;
}

</style>
