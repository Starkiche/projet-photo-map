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

    <div v-if="isLoading && lists.length === 0" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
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

    <!-- Même gabarit que HelpButton.vue (anneau + bouton circulaire élevé) — remplace l'ancien
         bouton "Créer une liste" centré en haut de page, iso ScrollToTopButton/HelpButton présents
         ailleurs dans l'app plutôt qu'un bouton de contenu classique. Occupe la position "base"
         (HelpButton.vue est repassé en position "raised" par défaut sur cet onglet, cf.
         ExplorePage.vue) — demande explicite. -->
    <div class="add-list-fab-wrapper" :style="{ '--mobile-profile-tabs-offset': `${mobileProfileTabsOffset}px` }">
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
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useAddressListsBrowse } from '@/composables/addressLists/useAddressListsBrowse'
import { useMobileProfileTabsButtonOffset } from '@/composables/utils/useProfileNavItems'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import ModalCreateAddressList from '@/views/addressListsPage/components/ModalCreateAddressList.vue'
import { mdiMagnify, mdiPlus } from '@mdi/js'
import { onMounted, ref, watch } from 'vue'
import ExploreAddressListCard from './ExploreAddressListCard.vue'

const { isLoading, lists, hasMore, load, search, loadMore } = useAddressListsBrowse()
const modalStore = useModalStore()
const mobileProfileTabsOffset = useMobileProfileTabsButtonOffset()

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
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

/* Même position/dimensions que .help-btn-wrapper--base (HelpButton.vue) : occupe la position
   "base" laissée libre puisque HelpButton reste en position "raised" par défaut sur cet onglet. */
.add-list-fab-wrapper {
  position: fixed !important;
  bottom: 30px;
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

@media (max-width: 1023px) {
  /* `--mobile-profile-tabs-offset` (posée en inline style) : remonte ce bouton au-dessus
     d'AppProfileMobileTabs.vue quand elle est affichée (mobile, profil de quelqu'un d'autre) —
     nulle sur Explorer, qui n'a pas de barre équivalente (cf. useProfileNavItems.ts). */
  .add-list-fab-wrapper {
    bottom: calc(86px + var(--mobile-profile-tabs-offset, 0px));
  }
}
</style>
