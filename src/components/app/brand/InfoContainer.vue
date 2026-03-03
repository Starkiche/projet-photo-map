<template>
  <div class="info-row">
    <div class="info-label">
      <BaseTypography :text="label" :variant="ITypographyVariant.body2" />
    </div>

    <div class="info-value">
      <slot name="action"></slot>
      <BaseTypography :variant="ITypographyVariant.body2" :text="valueText" class="font-weight-semiBold" />
    </div>

    <BaseDivider v-if="divider" />
  </div>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { computed } from 'vue'

interface IProps {
  label: string
  value?: string
  divider?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  label: '',
  value: '',
  divider: false
})

const valueText = computed(() => {
  return props.value ? String(props.value) : ''
})
</script>

<style>
.info-label {
  flex: 0 0 auto; /* largeur auto selon le texte */
  margin-right: 8px; /* petit espace entre label et valeur */
  color: #555; /* optionnel : texte gris */
}

.info-value {
  flex: 1 1 auto; /* prend le reste de l’espace */
  text-align: right; /* valeur alignée à droite */
  white-space: nowrap; /* empêche le retour à la ligne */
  overflow: hidden; /* si très long, tronque */
  text-overflow: ellipsis; /* affiche ... si tronqué */
}
</style>
