<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: min(480px, 92vw);">
    <template #dialog-text>
      <div class="pa-6 d-flex flex-column ga-5">
        <div class="d-flex align-center justify-space-between">
          <BaseTypography :variant="ITypographyVariant.h3" text="Personnaliser la tranche" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>

        <!-- Aperçu -->
        <div class="d-flex align-center ga-4">
          <div class="spine-preview" :style="previewStyle" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            :text="voyageName"
            class="font-weight-semiBold text-truncate"
          />
        </div>

        <!-- Couleur -->
        <div>
          <BaseTypography :variant="ITypographyVariant.body2" text="Couleur" class="font-weight-semiBold mb-2" />
          <div class="d-flex flex-wrap ga-2 align-center">
            <div
              v-for="color in SPINE_COLORS"
              :key="color"
              class="color-swatch"
              :class="{ 'color-swatch--selected': selectedColor === color }"
              :style="{ backgroundColor: color }"
              @click="selectedColor = color"
            />
            <div
              class="color-swatch color-swatch--custom"
              :style="{ backgroundColor: customColor }"
              @click="colorInputRef?.click()"
            >
              <v-icon :icon="mdiPencil" size="13" color="white" />
              <input
                ref="colorInputRef"
                type="color"
                v-model="customColor"
                class="hidden-input"
                @input="selectedColor = customColor"
              />
            </div>
          </div>
        </div>

        <!-- Motif -->
        <div>
          <BaseTypography :variant="ITypographyVariant.body2" text="Motif" class="font-weight-semiBold mb-2" />
          <div class="d-flex flex-wrap ga-2">
            <div
              v-for="pattern in SPINE_PATTERNS"
              :key="pattern.key"
              class="pattern-swatch"
              :class="{ 'pattern-swatch--selected': selectedPattern === pattern.key }"
              :style="{
                backgroundColor: selectedColor,
                backgroundImage: pattern.backgroundImage,
                backgroundSize: pattern.backgroundSize || 'auto',
                backgroundRepeat: 'repeat'
              }"
              @click="selectedPattern = pattern.key"
            >
              <span class="pattern-label">{{ pattern.label }}</span>
            </div>
          </div>
        </div>
        <div class="d-flex justify-end ga-3">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Sauvegarder" :loading="isLoading" @click="save()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useModifyVoyage } from '@/composables/voyages/useModifyVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiClose, mdiPencil } from '@mdi/js'
import { computed, ref } from 'vue'
import { SPINE_COLORS, SPINE_PATTERNS, type SpinePatternKey } from '../constants/spinePatterns'
import type { IVoyage } from '../interfaces/IVoyage'

interface IProps {
  voyage: IVoyage
  onUpdated?: (voyage: IVoyage) => void
}

const props = defineProps<IProps>()
const { close } = useModalStore()
const { modifyVoyage, isLoading } = useModifyVoyage()

const selectedColor = ref<string>(props.voyage.spineColor || SPINE_COLORS[0] || '#44593a')
const selectedPattern = ref<SpinePatternKey>((props.voyage.spinePattern as SpinePatternKey) || 'plain')
const customColor = ref<string>(props.voyage.spineColor || SPINE_COLORS[0] || '#44593a')
const colorInputRef = ref<HTMLInputElement | null>(null)

const voyageName = computed(() => props.voyage.title)

const previewStyle = computed(() => {
  const pattern = SPINE_PATTERNS.find((p) => p.key === selectedPattern.value)
  return {
    backgroundColor: selectedColor.value,
    backgroundImage:
      pattern?.backgroundImage !== 'none'
        ? `${pattern?.backgroundImage}, linear-gradient(to right, rgba(0,0,0,0.45), rgba(0,0,0,0.08))`
        : 'linear-gradient(to right, rgba(0,0,0,0.45), rgba(0,0,0,0.08))',
    backgroundSize: pattern?.backgroundSize ? `${pattern.backgroundSize}, auto` : 'auto'
  }
})

const save = async () => {
  const updated = await modifyVoyage({
    ...props.voyage,
    spineColor: selectedColor.value,
    spinePattern: selectedPattern.value
  })
  props.onUpdated?.(updated)
  close()
}
</script>

<style scoped>
.spine-preview {
  width: 28px;
  height: 80px;
  border-radius: 6px 0 0 6px;
  flex-shrink: 0;
  box-shadow: 2px 2px 8px rgba(0, 0, 0, 0.25);
}

.color-swatch {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  cursor: pointer;
  border: 2px solid transparent;
  transition:
    transform 0.15s,
    border-color 0.15s;
}

.color-swatch:hover {
  transform: scale(1.15);
}

.color-swatch--selected {
  border-color: rgb(var(--v-theme-on-surface));
  transform: scale(1.15);
}

.color-swatch--custom {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #f06, #a0f, #06f, #0f6);
  position: relative;
}

.hidden-input {
  position: absolute;
  width: 0;
  height: 0;
  opacity: 0;
  pointer-events: none;
}

.pattern-swatch {
  width: 60px;
  height: 44px;
  border-radius: 4px;
  cursor: pointer;
  border: 2px solid transparent;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 3px;
  transition:
    transform 0.15s,
    border-color 0.15s;
  position: relative;
}

.pattern-swatch:hover {
  transform: scale(1.05);
}

.pattern-swatch--selected {
  border-color: rgb(var(--v-theme-on-surface));
  transform: scale(1.05);
}

.pattern-label {
  font-size: 0.6rem;
  color: white;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
  font-weight: 600;
  white-space: nowrap;
}
</style>
