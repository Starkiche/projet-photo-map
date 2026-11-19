<template>
  <!-- « Déplacer vers… » (barre de sélection de la bibliothèque) : range les albums sélectionnés à la
       fin d'un étage, ou les sort du rangement. Rangement rapide, sur téléphone comme sur PC. -->
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="move-section">
        <BaseTypography :text="title" :variant="ITypographyVariant.h3" class="font-weight-bold mb-1" />
        <BaseTypography
          text="Les albums sont ajoutés à la fin de l'étage choisi."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis mb-3"
        />
        <div class="move-section__list">
          <div class="move-section__group">Étages</div>
          <button
            v-for="shelf in shelves"
            :key="shelf.id"
            type="button"
            class="move-section__option"
            :disabled="isLoading"
            @click="choose(shelf.id)"
          >
            <span class="move-section__tag">{{ (shelf.label || '?').slice(0, 2) }}</span>
            <span class="move-section__name">{{ shelf.label || 'Sans étiquette' }}</span>
            <span class="move-section__count">{{ albumCount(shelf) }}</span>
          </button>
          <div class="move-section__group">Autre</div>
          <button type="button" class="move-section__option" :disabled="isLoading" @click="choose(null)">
            <span class="move-section__tag">…</span>
            <span class="move-section__name">Non rangés</span>
          </button>
        </div>
        <PmBtn variant="outline" block class="mt-4" text="Annuler" :disabled="isLoading" @click="close()" />
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { computed, ref } from 'vue'
import { albumCount } from '@/helpers/LibraryLayout.helper'
import type { ILibraryShelf } from '../interfaces/ILibraryLayout'

const props = defineProps<{
  shelves: ILibraryShelf[]
  count: number
  // Étage choisi (null = non rangés) ; la fenêtre se ferme une fois la promesse résolue.
  onChoose: (shelfId: string | null) => Promise<void>
}>()

const { close } = useModalStore()
const isLoading = ref(false)

const title = computed(() => `Déplacer ${props.count} album${props.count > 1 ? 's' : ''} vers…`)

const choose = async (shelfId: string | null) => {
  isLoading.value = true
  try {
    await props.onChoose(shelfId)
    close()
  } catch {
    // Erreur déjà affichée par la page : la fenêtre reste ouverte pour réessayer.
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.move-section {
  display: flex;
  flex-direction: column;
  width: 400px;
  max-width: 100%;
  padding: 24px 20px 20px;
}

.move-section__list {
  max-height: 55vh;
  overflow-y: auto;
}

.move-section__group {
  margin: 12px 0 4px;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.move-section__option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px;
  border: 0;
  border-radius: var(--pm-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.move-section__option:hover,
.move-section__option:focus-visible {
  outline: none;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.move-section__option:disabled {
  cursor: progress;
  opacity: var(--pm-alpha-60);
}

.move-section__tag {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid rgb(var(--v-theme-pmGold));
  border-radius: var(--pm-radius-xs);
  background: rgb(var(--v-theme-pmParchment));
  color: rgb(var(--v-theme-pmUmber));
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.move-section__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: var(--pm-text-md);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.move-section__count {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
  font-variant-numeric: tabular-nums;
}
</style>
