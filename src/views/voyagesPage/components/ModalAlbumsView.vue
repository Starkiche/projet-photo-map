<template>
  <!-- « Affichage » de la page Albums : chaque choix avec un petit dessin de la page, qui s'applique et
       ferme la fenêtre au clic. L'interrupteur, lui, la laisse ouverte. -->
  <BaseDialog :fullscreen="false" scrollable card-class="rounded-xl" aria-label="Affichage des albums">
    <template #dialog-text>
      <div class="albums-view">
        <div class="d-flex align-center justify-space-between mb-3">
          <BaseTypography text="Affichage" :variant="ITypographyVariant.h3" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>
        <div class="albums-view__switch mb-4">
          <v-switch
            :model-value="switchOn"
            :loading="applying ? 'primary' : false"
            label="Affichage simplifié"
            color="primary"
            density="compact"
            hide-details
            inset
            aria-describedby="albums-view-switch-text"
            @update:model-value="toggleSimplified(!!$event)"
          />
          <div id="albums-view-switch-text" class="albums-view__text">
            Désactivez-le pour voir chaque album avec son design : livre, polaroïd, carte postale…
          </div>
        </div>
        <div class="albums-view__grid" role="group" aria-label="Affichage des albums">
          <button
            v-for="option in OPTIONS"
            :key="option.mode"
            type="button"
            class="pm-btn-reset albums-view__option"
            :class="{ 'albums-view__option--active': option.mode === mode }"
            :aria-pressed="option.mode === mode"
            @click="choose(option.mode)"
          >
            <svg class="albums-view__preview" viewBox="0 0 120 80" aria-hidden="true">
              <rect v-for="(r, i) in option.titles" :key="`t${i}`" :x="r[0]" :y="r[1]" :width="r[2]" :height="r[3]" rx="1.5" class="albums-view__line" />
              <rect v-for="(r, i) in option.albums" :key="`a${i}`" :x="r[0]" :y="r[1]" :width="r[2]" :height="r[3]" rx="2.5" class="albums-view__album" />
            </svg>
            <span class="albums-view__name">
              {{ option.name }}
              <v-icon v-if="option.mode === mode" :icon="mdiCheckCircle" size="16" color="primaryText" />
            </span>
            <span class="albums-view__text">{{ option.text }}</span>
          </button>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useAlbumsViewMode, type AlbumsViewMode } from '@/composables/utils/useAlbumsViewMode'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiCheckCircle, mdiClose } from '@mdi/js'
import { nextTick, ref } from 'vue'

// Rectangle du dessin : x, y, largeur, hauteur (page de 120 × 80 ; ce qui dépasse est coupé, comme
// une ligne qui défile).
type Rect = [number, number, number, number]

interface IViewOption {
  mode: AlbumsViewMode
  name: string
  text: string
  titles: Rect[]
  albums: Rect[]
}

const row = (y: number, count: number): Rect[] => Array.from({ length: count }, (_, i) => [10 + i * 36, y, 31, 20])

const OPTIONS: IViewOption[] = [
  {
    mode: 'list',
    name: 'Liste',
    text: 'Tous les albums, année par année',
    titles: [[10, 7, 22, 4]],
    albums: [
      [10, 16, 47, 25],
      [63, 16, 47, 25],
      [10, 47, 47, 25],
      [63, 47, 47, 25]
    ]
  },
  {
    mode: 'years',
    name: 'Lignes par année',
    text: 'Une ligne à faire glisser par année',
    titles: [
      [10, 7, 22, 4],
      [10, 43, 22, 4]
    ],
    albums: [...row(15, 4), ...row(51, 4)]
  },
  {
    mode: 'countries',
    name: 'Lignes par pays',
    text: 'Du pays qui a le plus d’albums au moins',
    titles: [
      [10, 7, 42, 4],
      [10, 43, 30, 4]
    ],
    albums: [...row(15, 4), ...row(51, 1)]
  }
]

const { close } = useModalStore()
const { mode, setMode, simplified, setSimplified } = useAlbumsViewMode()

// L'interrupteur bouge tout de suite, avec un indicateur de chargement ; la page derrière, plus longue à
// redessiner, ne change qu'une fois cela affiché à l'écran.
const switchOn = ref(simplified.value)
const applying = ref(false)
const nextPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

const toggleSimplified = async (value: boolean) => {
  switchOn.value = value
  if (applying.value) return
  applying.value = true
  // Boucle : l'interrupteur a pu être rebasculé pendant l'application.
  while (simplified.value !== switchOn.value) {
    await nextPaint()
    setSimplified(switchOn.value)
    await nextTick()
    await nextPaint()
  }
  applying.value = false
}

const choose = (value: AlbumsViewMode) => {
  setMode(value)
  close()
}
</script>

<style scoped>
.albums-view {
  width: 440px;
  max-width: 100%;
  padding: 20px;
}

.albums-view__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.albums-view__option {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border-radius: var(--pm-radius-md);
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  text-align: left;
  cursor: pointer;
}

.albums-view__option:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.albums-view__option--active {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary));
}

.albums-view__option:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primaryText));
  outline-offset: 3px;
}

.albums-view__preview {
  width: 100%;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.albums-view__line {
  fill: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}

.albums-view__album {
  fill: rgba(var(--v-theme-primary), var(--pm-alpha-60));
}

.albums-view__name {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  margin-top: 4px;
  font-size: var(--pm-text-md);
  font-weight: 700;
  line-height: 1.3;
}

.albums-view__text {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
  line-height: 1.35;
}
</style>
