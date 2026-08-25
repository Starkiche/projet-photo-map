<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 480px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Ajouter depuis mon répertoire" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>

        <BaseInputTextFields v-model="search" label="Rechercher une de mes adresses" :prepend-inner-icon="mdiMagnify" clearable class="mb-3" />

        <div v-if="isLoading" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="24" />
        </div>
        <div v-else-if="filteredAddresses.length === 0" class="py-4 text-center">
          <BaseTypography
            :text="myAddresses.length === 0 ? 'Vous n\'avez aucune adresse dans votre répertoire.' : 'Aucune adresse ne correspond, ou elles sont déjà toutes dans la liste.'"
            :variant="ITypographyVariant.body2"
            class="text-medium-emphasis"
          />
        </div>
        <div v-else style="max-height: 50vh; overflow-y: auto">
          <div v-for="adresse in filteredAddresses" :key="adresse.id" class="d-flex align-center justify-space-between py-2 px-1 address-row">
            <div style="min-width: 0">
              <BaseTypography :text="adresse.title" :variant="ITypographyVariant.body2" class="font-weight-semiBold text-truncate" />
              <BaseTypography :text="adresse.locationName" :variant="ITypographyVariant.caption" class="text-medium-emphasis text-truncate" />
            </div>
            <BaseBtnPrimary
              size="small"
              variant="outlined"
              text="Ajouter"
              :loading="addingId === adresse.id"
              @click="onAdd(adresse.id)"
            />
          </div>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useAddAddressToList } from '@/composables/addressLists/useAddAddressToList'
import { useGetAdressesList } from '@/composables/adresses/useGetAdressesList'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiClose, mdiMagnify } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{
  listId: number
  existingAddressIds: number[]
  onAdded: () => void
}>()

const { close } = useModalStore()
const authStore = useAuthStore()
const { getAdressesList, isLoading } = useGetAdressesList()
const { addAddressToList } = useAddAddressToList()

const myAddresses = ref<IAdresse[]>([])
const addedIds = ref<Set<number>>(new Set())
const search = ref('')
const addingId = ref<number | null>(null)

const filteredAddresses = computed(() => {
  const term = search.value.trim().toLowerCase()
  return myAddresses.value.filter(
    (a) => !props.existingAddressIds.includes(a.id) && !addedIds.value.has(a.id) && (!term || a.title.toLowerCase().includes(term))
  )
})

onMounted(async () => {
  if (!authStore.currentUsername) return
  myAddresses.value = await getAdressesList(authStore.currentUsername)
})

const onAdd = async (addressId: number) => {
  addingId.value = addressId
  const ok = await addAddressToList(props.listId, addressId)
  if (ok) {
    addedIds.value.add(addressId)
    props.onAdded()
  }
  addingId.value = null
}
</script>

<style scoped>
.address-row:hover {
  background: rgba(var(--v-theme-primary), 0.05);
  border-radius: 8px;
}
</style>
