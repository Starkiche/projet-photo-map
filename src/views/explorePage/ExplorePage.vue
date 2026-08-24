<template>
  <div class="px-5 py-6">
    <BaseTypography text="Explorer" :variant="ITypographyVariant.h1" class="text-center mb-2" />
    <BaseTypography
      text="Découvrez d'autres voyageurs et leurs profils"
      :variant="ITypographyVariant.body1"
      class="text-center text-medium-emphasis mb-6"
    />

    <div class="d-flex justify-center mb-6">
      <div style="width: min(500px, 100%)">
        <BaseInputTextFields
          v-model="searchInput"
          label="Rechercher un utilisateur"
          placeholder="Nom d'utilisateur ou nom affiché..."
          :prepend-inner-icon="mdiMagnify"
          clearable
        />
      </div>
    </div>

    <div v-if="isLoading && users.length === 0" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="users.length === 0" class="text-center py-8">
      <BaseTypography text="Aucun utilisateur trouvé" :variant="ITypographyVariant.body1" class="text-medium-emphasis" />
    </div>

    <div v-else class="explore-grid">
      <ExploreUserCard v-for="user in users" :key="user.username" :user="user" />
    </div>

    <div v-if="hasMore()" class="d-flex justify-center mt-6">
      <BaseBtnPrimary text="Charger plus" variant="outlined" :loading="isLoading" @click="loadMore()" />
    </div>
    <HelpButton v-if="isAuthenticated" page-key="explorer" :raised="false" />
  </div>
</template>

<script setup lang="ts">
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import { useExploreUsers } from '@/composables/users/useExploreUsers'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiMagnify } from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import ExploreUserCard from './components/ExploreUserCard.vue'

const loaderStore = useLoaderStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const { isLoading, users, hasMore, search, loadMore } = useExploreUsers()

const searchInput = ref('')
let debounceTimeout: ReturnType<typeof setTimeout> | null = null

watch(searchInput, (value) => {
  if (debounceTimeout) clearTimeout(debounceTimeout)
  debounceTimeout = setTimeout(() => search(value.trim()), 300)
})

onMounted(async () => {
  await search('')
  loaderStore.hide()
})
</script>

<style scoped>
.explore-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
</style>
