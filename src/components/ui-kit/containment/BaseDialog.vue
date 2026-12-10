<template>
  <v-dialog :fullscreen="props.fullscreen" :scrollable="props.scrollable" width="auto" scrim="rgba(var(--v-theme-pmBlack), var(--pm-alpha-50))">
    <template v-slot:default="{ isActive }">
      <v-card class="overflow-hidden" :class="[props.transparent ? 'bg-transparent' : '', props.cardClass ?? '']" :style="props.cardStyle">
        <v-card-title v-if="slots['dialog-title']" :class="[props.transparent ? '' : 'border-b', props.titleClass ?? '']">
          <slot name="dialog-title"></slot>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="isActive.value = false" />
        </v-card-title>

        <v-card-subtitle v-if="slots['dialog-subtitle']" class="opacity-100">
          <slot name="dialog-subtitle"></slot>
        </v-card-subtitle>

        <v-card-text v-if="slots['dialog-text']" class="pa-0 pm-text-lg">
          <slot name="dialog-text"></slot>
        </v-card-text>

        <v-card-actions
          v-if="slots['dialog-actions']"
          :class="
            props.transparent ? 'd-flex justify-end align-center pa-2' : 'border-t d-flex justify-end align-center pa-2'
          "
        >
          <slot name="dialog-actions"></slot>
        </v-card-actions>
      </v-card>
    </template>
  </v-dialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiClose } from '@mdi/js'

interface IProps {
  transparent?: boolean
  fullscreen?: boolean
  // Le contenu (dialog-text) défile quand il dépasse la hauteur de l'écran, au lieu d'être coupé.
  scrollable?: boolean
  cardClass?: string
  cardStyle?: string
  titleClass?: string
}

const props = withDefaults(defineProps<IProps>(), {
  transparent: false,
  scrollable: false
})

const slots = defineSlots()
</script>

<style scoped>
/* Filet de sécurité de largeur : `.v-overlay__content` (le conteneur Vuetify autour de la carte)
   a sa propre marge (24px de chaque côté par défaut), donc sa largeur réellement disponible est
   `100vw - 48px`, pas `100vw`. Les `card-style` des différents modals calculent leur `max-width`
   en `vw` sur la largeur totale de l'écran (ex: 95vw) sans tenir compte de cette marge — sur un
   écran étroit, la carte dépasse alors son propre conteneur et déborde visuellement à droite,
   toujours du même côté puisque le conteneur est centré mais pas son contenu (mesuré : carte à
   358.8px pour un conteneur de 342px de large sur un viewport de 390px). `!important` nécessaire
   ici : un attribut `style` inline (le `card-style` de chaque modal) prime toujours sur une règle
   de classe, ce filet doit donc pouvoir s'imposer par-dessus quel que soit le `max-width` demandé. */
.v-card {
  max-width: 100% !important;
}
</style>
