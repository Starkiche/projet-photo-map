<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 480px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Créer une liste d'adresses" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <BaseInputTextFields
          v-model="title"
          label="Titre"
          placeholder="Ex : Les meilleures adresses de Lisbonne"
          :error-messages="errors.title"
          class="mb-3"
          @update:model-value="errors.title = ''"
        />

        <BaseInputTextarea v-model="description" placeholder="Description (optionnelle)" :max-length="500" class="mb-4" />

        <BaseTypography text="Qui peut ajouter des adresses à cette liste ?" :variant="ITypographyVariant.body2" class="font-weight-semiBold mb-2" />
        <v-radio-group v-model="contributionScope" density="comfortable" hide-details class="mb-2">
          <v-radio value="everyone" color="primary">
            <template #label>
              <div>
                <BaseTypography text="Tout le monde" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
                <BaseTypography text="N'importe quel utilisateur connecté peut y ajouter ses adresses." :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
              </div>
            </template>
          </v-radio>
          <v-radio value="followers" color="primary">
            <template #label>
              <div>
                <BaseTypography text="Mes abonnés uniquement" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
                <BaseTypography text="Visible par tout le monde, mais seuls vos abonnés peuvent y ajouter des adresses." :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
              </div>
            </template>
          </v-radio>
        </v-radio-group>

        <div class="d-flex justify-end ga-3 mt-4">
          <PmBtn variant="outline" text="Annuler" @click="close()" />
          <PmBtn text="Créer" :loading="isLoading" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useCreateAddressList } from '@/composables/addressLists/useCreateAddressList'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import type { IAddressListContributionScope } from '@/views/addressListsPage/interfaces/IAddressList'
import { mdiClose } from '@mdi/js'
import { ref } from 'vue'

const { close } = useModalStore()
const { createAddressList, isLoading } = useCreateAddressList()

const title = ref('')
const description = ref('')
const contributionScope = ref<IAddressListContributionScope>('everyone')
const errors = ref({ title: '' })

const confirm = async () => {
  if (!title.value.trim()) {
    errors.value.title = 'Le titre est requis'
    return
  }
  const id = await createAddressList({ title: title.value, description: description.value, contributionScope: contributionScope.value })
  if (id) {
    close()
    router.push({ name: RouteName.ADDRESS_LIST_DETAIL, params: { id } })
  }
}
</script>
