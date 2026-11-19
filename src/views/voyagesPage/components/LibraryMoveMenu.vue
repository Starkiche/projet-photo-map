<template>
  <!-- Mode « Ranger » : « Placer dans un étage » sur chaque album et chaque objet (LibraryShelves.vue)
       — liste des étages par étiquette, un clic l'envoie à la fin de l'étage choisi (sans le
       glisser). Dernière entrée : « Non rangés » pour un album, « Ne plus exposer » pour un objet.
       `compact` : bouton rond (objets, plus étroits qu'un album). -->
  <v-menu location="bottom center" :offset="6">
    <template #activator="{ props: menuProps }">
      <PmIconBtn v-if="compact" v-bind="menuProps" class="lib-move-btn" :icon="mdiBookshelf" label="Placer dans un étage" variant="solid" size="sm" />
      <PmBtn v-else v-bind="menuProps" class="lib-move-btn" size="sm" :icon="mdiBookshelf" text="Placer dans un étage" />
    </template>
    <v-list density="compact" class="lib-move-menu">
      <v-list-subheader>Placer dans…</v-list-subheader>
      <v-list-item
        v-for="shelf in shelves"
        :key="shelf.id"
        :title="shelf.label || 'Sans étiquette'"
        :subtitle="countLabel(shelf)"
        :disabled="shelf.id === currentId"
        :append-icon="shelf.id === currentId ? mdiCheck : undefined"
        @click="emit('move', shelf.id)"
      />
      <v-divider class="my-1" />
      <v-list-item
        :title="kind === 'object' ? 'Ne plus exposer' : 'Non rangés'"
        :disabled="currentId === null"
        :append-icon="currentId === null ? mdiCheck : undefined"
        @click="emit('move', null)"
      />
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { albumCount } from '@/helpers/LibraryLayout.helper'
import { mdiBookshelf, mdiCheck } from '@mdi/js'
import type { ILibraryResolvedShelf } from '../interfaces/ILibraryLayout'

withDefaults(
  defineProps<{
    shelves: ILibraryResolvedShelf[]
    // Étage où est l'élément (null = non rangés / pas exposé).
    currentId: string | null
    kind?: 'album' | 'object'
    compact?: boolean
  }>(),
  { kind: 'album', compact: false }
)

const emit = defineEmits<{ move: [shelfId: string | null] }>()

const countLabel = (shelf: ILibraryResolvedShelf) => {
  const albums = albumCount(shelf)
  const objects = shelf.items.length - albums
  const parts = [`${albums} album${albums > 1 ? 's' : ''}`]
  if (objects) parts.push(`${objects} objet${objects > 1 ? 's' : ''}`)
  return parts.join(' · ')
}
</script>

<style scoped>
.lib-move-btn {
  box-shadow: var(--pm-shadow-md);
  white-space: nowrap;
}

.lib-move-menu {
  min-width: 220px;
  max-height: 60vh;
  overflow-y: auto;
}
</style>
