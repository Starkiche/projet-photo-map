<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-3">
          <BaseTypography :variant="ITypographyVariant.h3" text="Recadrer la photo" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>
        <BaseTypography
          :text="
            guideAspectRatio
              ? 'Déplacez et zoomez pour cadrer la photo. Elle ne s\'affiche pas pareil sur téléphone et sur ordinateur (voir sous le cadre).'
              : 'Déplacez et zoomez pour choisir la partie visible : le cadre correspond exactement à la taille d\'affichage finale.'
          "
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis mb-3"
        />
        <Cropper
          ref="cropperRef"
          class="crop-area"
          :class="{ 'crop-area--guide': guideAspectRatio }"
          :style="guideStyle"
          :src="imageUrl"
          :stencil-props="{ aspectRatio }"
        />
        <div v-if="guideAspectRatio" class="crop-legend">
          <span class="crop-legend__item"><v-icon :icon="mdiCellphone" size="16" />Téléphone : tout le cadre</span>
          <span class="crop-legend__item"><v-icon :icon="mdiLaptop" size="16" />Ordinateur : seulement entre les pointillés (le haut et le bas assombris sont coupés)</span>
        </div>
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
import { mdiCellphone, mdiClose, mdiLaptop } from '@mdi/js'
import { Cropper } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'
import { computed, onBeforeUnmount, ref } from 'vue'

// `guideAspectRatio` (plus large que `aspectRatio`) : bande centrée dessinée dans le cadre, pour montrer
// la partie qui reste visible sur un affichage plus allongé (couverture du profil sur PC).
const props = defineProps<{ file: File; aspectRatio: number; guideAspectRatio?: number; guideLabel?: string; onCropped: (blob: Blob) => void }>()

const { close } = useModalStore()

const cropperRef = ref<InstanceType<typeof Cropper>>()
const imageUrl = URL.createObjectURL(props.file)
const isProcessing = ref(false)

// Hauteur de la bande en % du cadre (même largeur, ratio plus allongé), centrée verticalement.
const guideStyle = computed(() => {
  if (!props.guideAspectRatio) return undefined
  const height = (props.aspectRatio / props.guideAspectRatio) * 100
  return { '--crop-guide-height': `${height}%`, '--crop-guide-top': `${(100 - height) / 2}%`, '--crop-guide-label': JSON.stringify(props.guideLabel ?? '') }
})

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

/* Repère « ordinateur », dessiné sur le cadre de la librairie (bloc positionné qui suit le
   recadrage), sans intercepter les gestes : ::before = la bande (pointillés + étiquette),
   ::after = voile sur le haut et le bas du cadre, visibles sur téléphone seulement. */
.crop-area--guide :deep(.vue-rectangle-stencil)::before,
.crop-area--guide :deep(.vue-rectangle-stencil)::after {
  position: absolute;
  left: 0;
  right: 0;
  pointer-events: none;
}

.crop-area--guide :deep(.vue-rectangle-stencil)::before {
  content: var(--crop-guide-label);
  z-index: 1;
  top: var(--crop-guide-top);
  height: var(--crop-guide-height);
  padding: 4px 8px;
  border-top: 2px dashed rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  border-bottom: 2px dashed rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  text-align: center;
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  color: rgb(var(--v-theme-pmWhite));
  text-shadow: 0 1px 2px rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
}

.crop-area--guide :deep(.vue-rectangle-stencil)::after {
  content: '';
  top: 0;
  bottom: 0;
  background: linear-gradient(
    to bottom,
    rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) var(--crop-guide-top),
    transparent var(--crop-guide-top),
    transparent calc(var(--crop-guide-top) + var(--crop-guide-height)),
    rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) calc(var(--crop-guide-top) + var(--crop-guide-height))
  );
}

.crop-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-top: 10px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.crop-legend__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
