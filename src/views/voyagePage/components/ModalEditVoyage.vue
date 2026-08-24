<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Modifier l'album" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>
        <div style="max-height: 65vh; overflow-y: auto" class="pr-1">
          <v-form>
            <VoyageFormFields ref="formFieldsRef" v-model="form" />
          </v-form>
        </div>
        <div class="d-flex justify-end ga-3 mt-6">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Confirmer" :loading="isLoading" @click="submit" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import VoyageFormFields from '@/views/voyagesPage/components/VoyageFormFields.vue'
import { useModifyVoyage } from '@/composables/voyages/useModifyVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiClose } from '@mdi/js'
import { ref } from 'vue'

const props = defineProps<{ voyage: IVoyage; onModified?: (voyage: IVoyage) => void }>()

const { modifyVoyage, isLoading } = useModifyVoyage()
const { close } = useModalStore()

const formFieldsRef = ref<InstanceType<typeof VoyageFormFields>>()

const form = ref<IVoyage>({
  ...props.voyage,
  locations: [...props.voyage.locations],
  tags: [...(props.voyage.tags ?? [])],
  visibility: props.voyage.visibility ?? 'public'
})

const submit = async () => {
  if (!formFieldsRef.value?.validate()) return
  const updated = await modifyVoyage(form.value)
  props.onModified?.(updated)
  close()
}
</script>

<style scoped></style>
