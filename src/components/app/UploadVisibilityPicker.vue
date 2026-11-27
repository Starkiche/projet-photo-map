<template>
  <!-- Visibilité des photos et vidéos qu'on s'apprête à envoyer (création d'album, ajout à un album).
       Seuls les choix permis par l'album sont proposés (même règle que le serveur,
       backend lib/photoVisibility.ts) ; modifiable ensuite photo par photo. -->
  <div class="upload-visibility">
    <span class="upload-visibility__label">Visibilité des photos</span>
    <div v-if="options.length > 1" class="d-flex flex-wrap ga-2" role="radiogroup" aria-label="Visibilité des photos">
      <PmChip
        v-for="option in options"
        :key="option.value"
        size="sm"
        role="radio"
        :aria-checked="modelValue === option.value"
        :active="modelValue === option.value"
        :icon="option.icon"
        :text="option.label"
        @click="emit('update:modelValue', option.value)"
      />
    </div>
    <span class="upload-visibility__hint">
      <template v-if="options.length === 1">Album privé : les photos ne seront visibles que par vous.</template>
      <template v-else>{{ selectedOption.description }} · modifiable ensuite, photo par photo.</template>
    </span>
  </div>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import type { PhotoVisibility } from '@/services/voyageService'
import { PHOTO_VISIBILITY_OPTIONS, allowedUploadVisibilities, photoVisibilityOption } from '@/views/voyagePage/constants/photoVisibility'
import { computed, watch } from 'vue'

const props = defineProps<{
  modelValue: PhotoVisibility
  // Visibilité de l'album : plafond des choix (abonnés → abonnés ou privé ; privé → privé).
  albumVisibility: PhotoVisibility
}>()
const emit = defineEmits<{ 'update:modelValue': [value: PhotoVisibility] }>()

const options = computed(() => {
  const allowed = allowedUploadVisibilities(props.albumVisibility)
  return PHOTO_VISIBILITY_OPTIONS.filter((o) => allowed.includes(o.value))
})
const selectedOption = computed(() => photoVisibilityOption(props.modelValue))

// Album devenu plus fermé (étape précédente de la création) : choix ramené dans ce qu'il permet.
watch(
  options,
  (list) => {
    if (!list.some((o) => o.value === props.modelValue)) emit('update:modelValue', list[0]!.value)
  },
  { immediate: true }
)
</script>

<style scoped>
.upload-visibility {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}

.upload-visibility__label {
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.upload-visibility__hint {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
