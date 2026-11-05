<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 480px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Modifier la description" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <BaseInputTextarea v-model="description" placeholder="Description (optionnelle)" :max-length="500" />

        <div class="d-flex justify-end ga-3 mt-4">
          <PmBtn variant="outline" text="Annuler" @click="close()" />
          <PmBtn text="Enregistrer" :loading="isLoading" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useUpdateAddressListDescription } from '@/composables/addressLists/useUpdateAddressListDescription'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiClose } from '@mdi/js'
import { ref } from 'vue'

const props = defineProps<{
  listId: number
  initialDescription: string
  onUpdated: (description: string) => void
}>()

const { close } = useModalStore()
const { updateDescription, isLoading } = useUpdateAddressListDescription()

const description = ref(props.initialDescription)

const confirm = async () => {
  const ok = await updateDescription(props.listId, description.value.trim())
  if (ok) {
    close()
    props.onUpdated(description.value.trim())
  }
}
</script>
