<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Modifier l'album" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div style="max-height: 70vh; overflow-y: auto" class="pa-2">
        <v-form>
          <VoyageFormFields ref="formFieldsRef" v-model="form" />
        </v-form>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary class="ma-2" text="Confirmer" :loading="isLoading" @click="submit" />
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
