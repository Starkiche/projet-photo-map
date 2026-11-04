<template>
  <div v-if="types.length" class="list-types">
    <!-- Répartition des adresses d'une liste par type : icône, nom du type et nombre d'adresses de ce
         type (adresseTypeConfig.ts). Une adresse peut avoir plusieurs types (ex. Restaurant et Bar) :
         elle compte alors dans chacun. -->
    <span
      v-for="t in types"
      :key="t.type"
      class="list-types__chip"
      :title="`${t.count} adresse${t.count > 1 ? 's' : ''} de type « ${t.type} »`"
      :style="{ '--type-color': typeColor(t.type) }"
    >
      <v-icon :icon="typeIcon(t.type)" size="14" />
      {{ t.type }}
      <span class="list-types__count">{{ t.count }}</span>
    </span>
  </div>
</template>

<script setup lang="ts">
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import { PALETTE } from '@/assets/styles/palette'

defineProps<{ types: { type: string; count: number }[] }>()

const typeIcon = (type: string) => getAdresseTypeConfig(type as IAdresseType).icon
// « Ville/Village » est noir : illisible en thème sombre, on prend la couleur du texte.
const typeColor = (type: string) => {
  const hex = getAdresseTypeConfig(type as IAdresseType).hexColor
  return hex === PALETTE.pmBlack ? 'rgb(var(--v-theme-on-surface))' : hex
}
</script>

<style scoped>
.list-types {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.list-types__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px 2px 8px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: var(--type-color);
  background: color-mix(in srgb, var(--type-color) 12%, transparent);
}

.list-types__count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: var(--pm-radius-pill);
  text-align: center;
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
  background: var(--type-color);
}
</style>

<style>
/* Thème sombre : couleurs de type foncées (café, boulangerie…) éclaircies pour rester lisibles. */
.v-theme--dark .list-types__chip {
  filter: brightness(1.6) saturate(1.1);
}
</style>
