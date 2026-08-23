<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Recadrer la photo" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div class="pa-4">
        <BaseTypography
          text="Déplacez et zoomez pour choisir la partie visible : le cadre correspond exactement à la taille d'affichage finale."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis mb-3"
        />
        <Cropper ref="cropperRef" class="crop-area" :src="imageUrl" :stencil-props="{ aspectRatio }" />
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary class="ma-2" text="Valider" :loading="isProcessing" @click="confirm" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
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
