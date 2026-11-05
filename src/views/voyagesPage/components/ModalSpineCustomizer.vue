<template>
  <!-- Personnaliser l'album : design du livre (constants/albumCardStyles.ts), couleur, et motif de
       tranche (design Classique seulement). Aperçu en direct avec la vraie carte de l'album ; chaque
       design est présenté par une miniature de la carte elle-même. -->
  <BaseDialog :fullscreen="false" card-class="customizer-card" card-style="width: min(860px, 96vw);">
    <template #dialog-text>
      <div class="customizer">
        <header class="customizer__header">
          <div>
            <div class="customizer__eyebrow">Personnaliser l'album</div>
            <div class="customizer__title">{{ voyage.title }}</div>
          </div>
          <button type="button" class="customizer__close" aria-label="Fermer" @click="close()">
            <v-icon :icon="mdiClose" size="20" />
          </button>
        </header>

        <div class="customizer__body">
          <!-- Aperçu -->
          <div class="customizer__preview">
            <div class="customizer__preview-inner">
              <VoyageCard :card-infos="previewVoyage" :max-width="280" :image-height="150" />
            </div>
          </div>

          <div class="customizer__controls">
            <!-- Design -->
            <section>
              <div class="customizer__label">Design</div>
              <template v-for="group in STYLE_GROUPS" :key="group.family">
              <div class="customizer__group">
                {{ group.label }}
                <RouterLink
                  v-if="group.family === 'other'"
                  :to="{ name: RouteName.PREMIUM }"
                  class="customizer__premium-tag"
                  title="Découvrir l'offre Premium"
                  @click="close()"
                >
                  <v-icon :icon="mdiCrownOutline" size="12" />
                  Premium
                </RouterLink>
              </div>
              <div class="customizer__styles">
                <button
                  v-for="style in group.styles"
                  :key="style.key"
                  type="button"
                  class="style-tile"
                  :class="{ 'style-tile--selected': selectedStyle === style.key }"
                  :aria-pressed="selectedStyle === style.key"
                  @click="selectedStyle = style.key"
                >
                  <span class="style-tile__thumb">
                    <span class="style-tile__scaled">
                      <VoyageCard :card-infos="thumbVoyage(style.key)" :max-width="260" :image-height="120" />
                    </span>
                  </span>
                  <span v-if="isLocked(style.key)" class="style-tile__lock" aria-label="Réservé à l'offre Premium">
                    <v-icon :icon="mdiLockOutline" size="13" />
                  </span>
                  <span class="style-tile__name">{{ style.label }}</span>
                </button>
              </div>
              </template>
              <div class="customizer__hint">{{ selectedStyleInfo.description }}</div>
              <!-- Design Premium choisi sans l'offre : aperçu possible, enregistrement bloqué. -->
              <div v-if="isLocked(selectedStyle)" class="customizer__premium-notice">
                <v-icon :icon="mdiCrownOutline" size="18" />
                <span>Ce design est réservé à l'offre Premium.</span>
                <RouterLink :to="{ name: RouteName.PREMIUM }" class="customizer__premium-link" @click="close()">Découvrir Premium</RouterLink>
              </div>
            </section>

            <!-- Couleur -->
            <section>
              <div class="customizer__label">Couleur</div>
              <div class="d-flex flex-wrap ga-2 align-center">
                <button
                  v-for="color in SPINE_COLORS"
                  :key="color"
                  type="button"
                  class="color-swatch"
                  :class="{ 'color-swatch--selected': selectedColor === color }"
                  :style="{ backgroundColor: color }"
                  :aria-label="`Couleur ${color}`"
                  @click="selectedColor = color"
                />
                <button
                  type="button"
                  class="color-swatch color-swatch--custom"
                  :class="{ 'color-swatch--selected': isCustomColor }"
                  aria-label="Couleur personnalisée"
                  @click="colorInputRef?.click()"
                >
                  <v-icon :icon="mdiPencil" size="13" color="white" />
                  <input ref="colorInputRef" v-model="customColor" type="color" class="hidden-input" @input="selectedColor = customColor" />
                </button>
              </div>
            </section>

            <!-- Motif (tranche du design Classique) -->
            <section v-if="selectedStyleInfo.usesPattern">
              <div class="customizer__label">Motif de la tranche</div>
              <div class="d-flex flex-wrap ga-2">
                <button
                  v-for="pattern in SPINE_PATTERNS"
                  :key="pattern.key"
                  type="button"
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
                </button>
              </div>
            </section>
          </div>
        </div>

        <footer class="customizer__footer">
          <BaseBtnPrimary variant="text" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Enregistrer" :prepend-icon="mdiCheck" :loading="isLoading" :disabled="isLocked(selectedStyle)" @click="save()" />
        </footer>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import { useModifyVoyage } from '@/composables/voyages/useModifyVoyage'
import { PREMIUM_CARD_STYLES } from '@/constants/plans'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { usePlanStore } from '@/stores/planStore'
import { mdiCheck, mdiClose, mdiCrownOutline, mdiLockOutline, mdiPencil } from '@mdi/js'
import { computed, defineAsyncComponent, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ALBUM_CARD_STYLES, resolveAlbumCardStyle, type AlbumCardStyle } from '../constants/albumCardStyles'
import { SPINE_COLORS, SPINE_PATTERNS, type SpinePatternKey } from '../constants/spinePatterns'
import type { IVoyage } from '../interfaces/IVoyage'

// Chargée à la demande : VoyageCard importe elle-même cette modale.
const VoyageCard = defineAsyncComponent(() => import('./VoyageCard.vue'))

interface IProps {
  voyage: IVoyage
  onUpdated?: (voyage: IVoyage) => void
}

const props = defineProps<IProps>()
const { close } = useModalStore()
const { modifyVoyage, isLoading } = useModifyVoyage()

const selectedStyle = ref<AlbumCardStyle>(resolveAlbumCardStyle(props.voyage.cardStyle))
const selectedColor = ref<string>(props.voyage.spineColor || SPINE_COLORS[0] || '#44593a')
const selectedPattern = ref<SpinePatternKey>((props.voyage.spinePattern as SpinePatternKey) || 'plain')
const customColor = ref<string>(props.voyage.spineColor || SPINE_COLORS[0] || '#44593a')
const colorInputRef = ref<HTMLInputElement | null>(null)

const STYLE_GROUPS = [
  { family: 'book', label: 'Livres', styles: ALBUM_CARD_STYLES.filter((s) => s.family === 'book') },
  { family: 'other', label: 'Autres styles', styles: ALBUM_CARD_STYLES.filter((s) => s.family === 'other') }
]

// « Autres styles » réservés au premium (le serveur refuse aussi, cf. modifyVoyage) ; un album qui a
// déjà ce design le garde (cas d'un design gardé de côté puis rendu, cf. lib/plans.ts).
const planStore = usePlanStore()
const isLocked = (style: string) =>
  !planStore.isPremium && (PREMIUM_CARD_STYLES as readonly string[]).includes(style) && style !== props.voyage.cardStyle

const isCustomColor = computed(() => !SPINE_COLORS.includes(selectedColor.value))
const selectedStyleInfo = computed(() => ALBUM_CARD_STYLES.find((s) => s.key === selectedStyle.value)!)

// Aperçu : la vraie carte de l'album avec les choix en cours.
const previewVoyage = computed<IVoyage>(() => ({
  ...props.voyage,
  cardStyle: selectedStyle.value,
  spineColor: selectedColor.value,
  spinePattern: selectedPattern.value
}))

// Miniatures : carte allégée (sans lieux, thèmes ni résumé) dans chaque design, à la couleur choisie.
const thumbVoyage = (style: AlbumCardStyle): IVoyage => ({
  ...previewVoyage.value,
  cardStyle: style,
  locations: [],
  tags: [],
  resume: ''
})

const save = async () => {
  const updated = await modifyVoyage({
    ...props.voyage,
    cardStyle: selectedStyle.value,
    spineColor: selectedColor.value,
    spinePattern: selectedPattern.value
  })
  props.onUpdated?.(updated)
  close()
}
</script>

<style scoped>
.customizer {
  display: flex;
  flex-direction: column;
  max-height: min(860px, 92vh);
}

.customizer__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 14px;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.customizer__eyebrow {
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

.customizer__title {
  margin-top: 2px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.2;
}

.customizer__close {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  cursor: pointer;
}

.customizer__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 320px 1fr;
}

/* Aperçu : fond légèrement teinté, carte centrée (place pour les pages et décors qui dépassent). */
.customizer__preview {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 28px 18px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  border-right: 1px solid rgba(var(--v-border-color), 0.12);
}

.customizer__preview-inner {
  width: 100%;
  max-width: 290px;
  pointer-events: none;
}

.customizer__controls {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 20px 24px 24px;
  min-width: 0;
}

.customizer__label {
  margin-bottom: 10px;
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.customizer__group {
  margin: 4px 0 8px;
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.customizer__premium-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
  letter-spacing: 0.04em;
  text-decoration: none;
  transition: background 0.15s;
}

.customizer__premium-tag:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-25));
}

.customizer__premium-notice {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.customizer__premium-notice .v-icon {
  color: rgb(var(--v-theme-primary));
}

.customizer__premium-link {
  margin-left: auto;
  font-weight: 800;
  color: rgb(var(--v-theme-primary));
}

.customizer__styles + .customizer__group {
  margin-top: 14px;
}

.customizer__hint {
  margin-top: 8px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.customizer__styles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 10px;
}

/* Miniature : la carte rendue à sa taille réelle puis réduite. */
.style-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 6px 8px;
  border: 2px solid transparent;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  color: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    transform 0.15s;
}

.style-tile:hover {
  transform: translateY(-2px);
}

.style-tile--selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.style-tile {
  position: relative;
}

.style-tile__lock {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-sm);
}

.style-tile__thumb {
  position: relative;
  width: 92px;
  height: 92px;
  overflow: hidden;
  pointer-events: none;
}

.style-tile__scaled {
  position: absolute;
  top: 2px;
  left: 0;
  width: 260px;
  transform: scale(0.34);
  transform-origin: top left;
}

.style-tile__name {
  font-size: var(--pm-text-xs);
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
}

.color-swatch {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 2px solid transparent;
  box-shadow: var(--pm-ring);
  cursor: pointer;
  transition:
    transform 0.15s,
    border-color 0.15s;
}

.color-swatch:hover {
  transform: scale(1.12);
}

.color-swatch--selected {
  border-color: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-ring-focus);
  transform: scale(1.12);
}

.color-swatch--custom {
  display: flex;
  align-items: center;
  justify-content: center;
  background: conic-gradient(#f06, #fa0, #ff0, #0c6, #06f, #a0f, #f06);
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
  border-radius: var(--pm-radius-sm);
  border: 2px solid transparent;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 3px;
  cursor: pointer;
  transition:
    transform 0.15s,
    border-color 0.15s;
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

.customizer__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
}

/* Mobile : aperçu réduit en haut, réglages dessous. */
@media (max-width: 700px) {
  .customizer__body {
    grid-template-columns: 1fr;
  }

  .customizer__preview {
    border-right: none;
    border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
    padding: 18px 12px 8px;
    height: 290px;
    overflow: hidden;
  }

  .customizer__preview-inner {
    transform: scale(0.72);
    transform-origin: top center;
  }

  .customizer__controls {
    padding: 16px;
  }

  .customizer__styles {
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  }
}
</style>

<style>
.customizer-card {
  border-radius: var(--pm-radius-xl) !important;
}
</style>
