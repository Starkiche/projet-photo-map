<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-3">
          <BaseTypography :variant="ITypographyVariant.h3" text="Recadrer la photo" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>
        <BaseTypography
          text="Déplacez et zoomez pour choisir la partie visible : le cadre correspond exactement à la taille d'affichage finale."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis mb-3"
        />
        <Cropper ref="cropperRef" class="crop-area" :src="imageUrl" :stencil-props="{ aspectRatio }" />
        <div class="d-flex justify-end ga-3 mt-4">
          <PmBtn variant="outline" text="Annuler" @click="close()" />
          <PmBtn text="Valider" :loading="isProcessing" @click="confirm" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiClose } from '@mdi/js'
import { Cropper } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'
import { onBeforeUnmount, ref } from 'vue'

const props = defineProps<{ file: File; aspectRatio: number; onCropped: (blob: Blob) => void }>()

const { close } = useModalStore()

const cropperRef = ref<InstanceType<typeof Cropper>>()
const imageUrl = URL.createObjectURL(props.file)
const isProcessing = ref(false)

onBeforeUnmount(() => URL.revokeObjectURL(imageUrl))

const confirm = () => {
  const canvas = cropperRef.value?.getResult()?.canvas
  if (!canvas) return
  isProcessing.value = true
  canvas.toBlob(
    (blob: Blob | null) => {
      isProcessing.value = false
      if (blob) props.onCropped(blob)
      close()
    },
    'image/jpeg',
    0.9
  )
}
</script>

<style scoped>
.crop-area {
  max-height: 60vh;
  width: min(720px, 80vw);
}
</style>
