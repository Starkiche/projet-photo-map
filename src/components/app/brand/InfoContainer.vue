<template>
  <div>
    <div class="info-row">
      <div class="info-label">
        <v-icon v-if="icon" :icon="icon" size="16" class="info-label-icon" />
        <BaseTypography :text="label" :variant="ITypographyVariant.caption" class="text-uppercase font-weight-semiBold" text-color="on-surface" />
      </div>

      <div class="info-value">
        <slot name="action"></slot>
        <BaseTypography :variant="ITypographyVariant.body2" :text="valueText" class="font-weight-semiBold" />
      </div>
    </div>

    <!-- Hors de .info-row (flex) exprès : v-divider est large de 100% par défaut, le laisser comme
         3e élément de la ligne flex lui faisait réclamer toute la largeur disponible et écrasait
         .info-value à une largeur quasi nulle (bug réel : la valeur devenait invisible). -->
    <BaseDivider v-if="divider" class="mt-1" />
  </div>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { computed } from 'vue'

interface IProps {
  label: string
  value?: string
  divider?: boolean
  icon?: string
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

<style scoped>
.info-row {
  display: flex;
  align-items: center;
  padding: 6px 0;
}

/* `opacity` plutôt qu'une couleur CSS ici : BaseTypography fixe déjà sa propre couleur en style
   inline (`:text-color`), qui l'emporterait de toute façon sur un `color` posé sur ce parent — un
   `color` ici serait donc silencieusement sans effet. `opacity` s'applique lui au rendu de tout le
   sous-arbre, icône comprise, indépendamment de la couleur choisie par BaseTypography. */
.info-label {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  margin-right: 8px;
  opacity: var(--pm-alpha-75);
  letter-spacing: 0.03em;
}

.info-value {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
