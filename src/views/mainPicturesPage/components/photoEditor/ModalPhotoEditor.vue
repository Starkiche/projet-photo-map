<template>
  <!-- Éditeur de photo plein écran (fond sombre, comme les éditeurs des téléphones). Mobile : photo en
       haut, outils en bas, onglets tout en bas. PC : photo à gauche, panneau d'outils à droite.
       Onglets : Recadrer (formats, rotation, miroir, redressement), Réglages (lumière, couleur,
       détails), Filtres. Rendu en direct par le GPU (photoEditRenderer.ts). -->
  <BaseDialog fullscreen transparent persistent>
    <template #dialog-text>
      <div class="photo-editor" :class="{ 'photo-editor--desktop': isDesktop }">
        <header class="pe-topbar">
          <button type="button" class="pe-icon-btn" aria-label="Fermer" @click="requestClose">
            <v-icon :icon="mdiClose" size="22" />
          </button>
          <!-- Titre seulement sur PC : sur mobile, la place va aux actions. -->
          <div class="pe-topbar__title">{{ isDesktop ? 'Retoucher' : '' }}</div>
          <div class="pe-topbar__actions">
            <button type="button" class="pe-icon-btn" aria-label="Annuler" :disabled="!canUndo" @click="undo">
              <v-icon :icon="mdiUndo" size="20" />
            </button>
            <button type="button" class="pe-icon-btn" aria-label="Rétablir" :disabled="!canRedo" @click="redo">
              <v-icon :icon="mdiRedo" size="20" />
            </button>
            <v-menu location="bottom end" :offset="6">
              <template #activator="{ props: menuProps }">
                <button v-bind="menuProps" type="button" class="pe-icon-btn" aria-label="Plus d'options" :disabled="isBusy || !isReady">
                  <v-icon :icon="mdiDotsVertical" size="20" />
                </button>
              </template>
              <!-- Couleurs fixes (comme tout l'éditeur, toujours sombre) : la liste Vuetify prenait
                   celles du thème du site, quasi invisibles sur ce fond en mode sombre. -->
              <div class="pe-menu">
                <button type="button" class="pe-menu__item" :disabled="isCurrentIdentity" @click="resetAll">
                  <v-icon :icon="mdiBackupRestore" size="20" />
                  Tout réinitialiser
                </button>
                <button v-if="isEdited" type="button" class="pe-menu__item" @click="askRevert">
                  <v-icon :icon="mdiRestore" size="20" />
                  Rétablir l'original
                </button>
              </div>
            </v-menu>
            <button type="button" class="pe-save-btn" :disabled="isBusy || !isReady" @click="save">
              <v-progress-circular v-if="saving" indeterminate size="16" width="2" />
              <v-icon v-else :icon="mdiCheck" size="18" />
              Enregistrer
            </button>
          </div>
        </header>

        <div class="pe-body">
          <div ref="stageRef" class="pe-stage">
            <div class="pe-canvas-box" :style="canvasBoxStyle">
              <canvas ref="canvasRef" class="pe-canvas" />
              <PhotoEditorCropOverlay
                v-if="isReady && tab === 'crop' && !showOriginal"
                v-model:crop="settings.crop"
                :ratio="currentRatio"
                :frame-width="frame.width"
                :frame-height="frame.height"
                :fine-grid="straightening"
                @commit="commit"
              />
            </div>
            <div v-if="!isReady && !loadError" class="pe-stage__overlay">
              <v-progress-circular indeterminate color="white" />
            </div>
            <div v-if="loadError" class="pe-stage__overlay pe-stage__overlay--error">
              <v-icon :icon="mdiImageEditOutline" size="40" />
              <div>{{ loadError }}</div>
            </div>
            <!-- Avant / après : maintenir appuyé pour voir l'original. -->
            <button
              v-if="isReady"
              type="button"
              class="pe-compare"
              :class="{ 'pe-compare--active': showOriginal }"
              @pointerdown.prevent="showOriginal = true"
              @pointerup="showOriginal = false"
              @pointerleave="showOriginal = false"
              @pointercancel="showOriginal = false"
              @contextmenu.prevent
            >
              <v-icon :icon="mdiCompare" size="18" />
              {{ showOriginal ? 'Avant' : 'Maintenir : avant' }}
            </button>
          </div>

          <aside class="pe-panel">
            <div class="pe-tab-content">
              <!-- ===== Recadrer ===== -->
              <template v-if="tab === 'crop'">
                <div class="pe-chips">
                  <button
                    v-for="a in ASPECTS"
                    :key="a.id"
                    type="button"
                    class="pe-chip"
                    :class="{ 'pe-chip--active': settings.aspect === a.id }"
                    @click="setAspect(a.id)"
                  >
                    {{ a.label }}
                  </button>
                </div>
                <div class="pe-tools-row">
                  <button type="button" class="pe-tool" @click="rotateBy(-1)">
                    <v-icon :icon="mdiRotateLeft" size="22" />
                    <span>Pivoter</span>
                  </button>
                  <button type="button" class="pe-tool" @click="rotateBy(1)">
                    <v-icon :icon="mdiRotateRight" size="22" />
                    <span>Pivoter</span>
                  </button>
                  <button type="button" class="pe-tool" :class="{ 'pe-tool--active': settings.flipH }" @click="flip('h')">
                    <v-icon :icon="mdiFlipHorizontal" size="22" />
                    <span>Miroir</span>
                  </button>
                  <button type="button" class="pe-tool" :class="{ 'pe-tool--active': settings.flipV }" @click="flip('v')">
                    <v-icon :icon="mdiFlipVertical" size="22" />
                    <span>Vertical</span>
                  </button>
                  <button type="button" class="pe-tool" @click="resetGeometry">
                    <v-icon :icon="mdiBackupRestore" size="22" />
                    <span>Réinit.</span>
                  </button>
                </div>
                <div class="pe-slider-block" @dblclick="setStraighten(0, true)">
                  <div class="pe-slider-head">
                    <span>Redresser</span>
                    <span class="pe-slider-value">{{ formatDegrees(settings.straighten) }}</span>
                  </div>
                  <v-slider
                    :model-value="settings.straighten"
                    :min="-45"
                    :max="45"
                    :step="0.5"
                    hide-details
                    color="white"
                    track-color="rgba(255,255,255,0.25)"
                    thumb-size="18"
                    @update:model-value="(v: number) => setStraighten(v)"
                    @start="straightening = true"
                    @end="onStraightenEnd"
                  />
                </div>
              </template>

              <!-- ===== Réglages ===== -->
              <template v-else-if="tab === 'adjust'">
                <!-- PC : tous les curseurs, par groupe. -->
                <template v-if="isDesktop">
                  <div v-for="group in ADJUSTMENT_GROUPS" :key="group" class="pe-group">
                    <div class="pe-group__title">{{ group }}</div>
                    <div
                      v-for="tool in toolsOf(group)"
                      :key="tool.key"
                      class="pe-slider-block"
                      @dblclick="resetTool(tool.key)"
                    >
                      <div class="pe-slider-head">
                        <span>{{ tool.label }}</span>
                        <span class="pe-slider-value">
                          {{ toolValue(tool.key) }}
                          <button
                            v-if="toolValue(tool.key) !== 0"
                            type="button"
                            class="pe-reset-dot"
                            :aria-label="`Réinitialiser : ${tool.label}`"
                            @click="resetTool(tool.key)"
                          >
                            <v-icon :icon="mdiClose" size="12" />
                          </button>
                        </span>
                      </div>
                      <v-slider
                        :model-value="toolValue(tool.key)"
                        :min="tool.min"
                        :max="100"
                        :step="1"
                        hide-details
                        color="white"
                        track-color="rgba(255,255,255,0.25)"
                        thumb-size="16"
                        @update:model-value="(v: number) => setTool(tool.key, v)"
                        @end="commit"
                      />
                    </div>
                  </div>
                </template>
                <!-- Mobile : un seul curseur, celui de l'outil choisi dans la liste en dessous. -->
                <template v-else>
                  <div class="pe-slider-block" @dblclick="resetTool(activeTool.key)">
                    <div class="pe-slider-head">
                      <span>{{ activeTool.label }}</span>
                      <span class="pe-slider-value">
                        {{ toolValue(activeTool.key) }}
                        <button
                          v-if="toolValue(activeTool.key) !== 0"
                          type="button"
                          class="pe-reset-dot"
                          :aria-label="`Réinitialiser : ${activeTool.label}`"
                          @click="resetTool(activeTool.key)"
                        >
                          <v-icon :icon="mdiClose" size="12" />
                        </button>
                      </span>
                    </div>
                    <v-slider
                      :model-value="toolValue(activeTool.key)"
                      :min="activeTool.min"
                      :max="100"
                      :step="1"
                      hide-details
                      color="white"
                      track-color="rgba(255,255,255,0.25)"
                      thumb-size="18"
                      @update:model-value="(v: number) => setTool(activeTool.key, v)"
                      @end="commit"
                    />
                  </div>
                  <div class="pe-tools-row pe-tools-row--scroll">
                    <button
                      v-for="tool in ADJUSTMENT_TOOLS"
                      :key="tool.key"
                      type="button"
                      class="pe-tool"
                      :class="{ 'pe-tool--active': activeToolKey === tool.key }"
                      @click="activeToolKey = tool.key"
                    >
                      <span class="pe-tool__icon">
                        <v-icon :icon="TOOL_ICONS[tool.key]" size="22" />
                        <span v-if="toolValue(tool.key) !== 0" class="pe-tool__dot" />
                      </span>
                      <span>{{ tool.label }}</span>
                    </button>
                  </div>
                </template>
              </template>

              <!-- ===== Filtres ===== -->
              <template v-else>
                <div class="pe-slider-block" :class="{ 'pe-slider-block--hidden': !settings.filter.id }">
                  <div class="pe-slider-head">
                    <span>Intensité</span>
                    <span class="pe-slider-value">{{ Math.round(settings.filter.intensity * 100) }}</span>
                  </div>
                  <v-slider
                    :model-value="Math.round(settings.filter.intensity * 100)"
                    :min="0"
                    :max="100"
                    :step="1"
                    :disabled="!settings.filter.id"
                    hide-details
                    color="white"
                    track-color="rgba(255,255,255,0.25)"
                    thumb-size="18"
                    @update:model-value="(v: number) => (settings.filter.intensity = v / 100)"
                    @end="commit"
                  />
                </div>
                <div class="pe-filters">
                  <button
                    v-for="f in filterOptions"
                    :key="f.id ?? 'none'"
                    type="button"
                    class="pe-filter"
                    :class="{ 'pe-filter--active': settings.filter.id === f.id }"
                    @click="selectFilter(f.id)"
                  >
                    <span class="pe-filter__thumb">
                      <img v-if="filterThumbs[f.id ?? 'none']" :src="filterThumbs[f.id ?? 'none']" alt="" />
                    </span>
                    <span class="pe-filter__label">{{ f.label }}</span>
                  </button>
                </div>
              </template>
            </div>

            <nav class="pe-tabs">
              <button
                v-for="t in TABS"
                :key="t.id"
                type="button"
                class="pe-tab"
                :class="{ 'pe-tab--active': tab === t.id }"
                @click="tab = t.id"
              >
                <v-icon :icon="t.icon" size="20" />
                <span>{{ t.label }}</span>
              </button>
            </nav>
          </aside>
        </div>

        <!-- Confirmation (abandon des modifications, rétablissement de l'original). -->
        <div v-if="confirmState" class="pe-confirm" @click.self="confirmState = null">
          <div class="pe-confirm__card">
            <div class="pe-confirm__title">{{ confirmState.title }}</div>
            <div class="pe-confirm__text">{{ confirmState.text }}</div>
            <div class="pe-confirm__actions">
              <button type="button" class="pe-confirm__btn" @click="confirmState = null">Annuler</button>
              <button type="button" class="pe-confirm__btn pe-confirm__btn--danger" @click="confirmState.onConfirm()">
                {{ confirmState.confirmLabel }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import { getPhotoEdit, getPhotoEditSource, revertPhotoEdit, savePhotoEdit, type IPhotoEditResult } from '@/services/photoEditService'
import useModalStore from '@/stores/modalStore'
import {
  mdiAutoFix,
  mdiBackupRestore,
  mdiBrightness6,
  mdiCheck,
  mdiCircleOpacity,
  mdiClose,
  mdiCompare,
  mdiContrastCircle,
  mdiCrop,
  mdiDotsVertical,
  mdiFlipHorizontal,
  mdiFlipVertical,
  mdiImageEditOutline,
  mdiImageFilterCenterFocusWeak,
  mdiPaletteOutline,
  mdiPlusMinusVariant,
  mdiRedo,
  mdiRestore,
  mdiRotateLeft,
  mdiRotateRight,
  mdiThermometer,
  mdiTune,
  mdiUndo,
  mdiWaterPercent,
  mdiWeatherNight,
  mdiWhiteBalanceSunny
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import PhotoEditorCropOverlay from './PhotoEditorCropOverlay.vue'
import { PhotoEditRenderer } from './photoEditRenderer'
import {
  ADJUSTMENT_TOOLS,
  ASPECTS,
  aspectRatio,
  centeredCrop,
  defaultSettings,
  frameSize,
  isIdentity,
  normalizeSettings,
  outputSize,
  PHOTO_FILTERS,
  renderParams,
  type AdjustmentKey,
  type AspectId,
  type IAdjustmentTool,
  type IPhotoEditSettings
} from './photoEditTypes'

const props = defineProps<{
  photo: IPhoto
  // Nouvelle version de la photo (fichier, dimensions), une fois enregistrée ou rétablie.
  onSaved?: (result: IPhotoEditResult) => void
}>()

type TabId = 'crop' | 'adjust' | 'filters'

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'crop', label: 'Recadrer', icon: mdiCrop },
  { id: 'adjust', label: 'Réglages', icon: mdiTune },
  { id: 'filters', label: 'Filtres', icon: mdiAutoFix }
]

const TOOL_ICONS: Record<AdjustmentKey, string> = {
  exposure: mdiPlusMinusVariant,
  brightness: mdiBrightness6,
  contrast: mdiContrastCircle,
  highlights: mdiWhiteBalanceSunny,
  shadows: mdiWeatherNight,
  saturation: mdiWaterPercent,
  vibrance: mdiPaletteOutline,
  temperature: mdiThermometer,
  sharpness: mdiImageFilterCenterFocusWeak,
  vignette: mdiCircleOpacity
}

const ADJUSTMENT_GROUPS = ['Lumière', 'Couleur', 'Détails'] as const
const toolsOf = (group: IAdjustmentTool['group']) => ADJUSTMENT_TOOLS.filter((t) => t.group === group)

const { close } = useModalStore()
const toast = useToast()
const { mdAndUp } = useDisplay()
const isDesktop = computed(() => mdAndUp.value)

const stageRef = ref<HTMLElement>()
const canvasRef = ref<HTMLCanvasElement>()

const settings = reactive<IPhotoEditSettings>(defaultSettings())
const tab = ref<TabId>('adjust')
const activeToolKey = ref<AdjustmentKey>('exposure')
const activeTool = computed(() => ADJUSTMENT_TOOLS.find((t) => t.key === activeToolKey.value)!)
const showOriginal = ref(false)
const straightening = ref(false)
const isReady = ref(false)
const loadError = ref('')
const isEdited = ref(false)
const saving = ref(false)
const reverting = ref(false)
const isBusy = computed(() => saving.value || reverting.value)
const sourceSize = reactive({ width: 1, height: 1 })
const stageSize = reactive({ width: 0, height: 0 })
const filterThumbs = ref<Record<string, string>>({})
const confirmState = ref<{ title: string; text: string; confirmLabel: string; onConfirm: () => void } | null>(null)

let renderer: PhotoEditRenderer | null = null
// Rendu hors écran à la taille réelle (enregistrement) et vignettes des filtres.
let exportRenderer: PhotoEditRenderer | null = null
let sourceUrl = ''

// --- Historique (annuler / rétablir) ---
const history = ref<string[]>([])
const historyIndex = ref(-1)
let initialSnapshot = ''
const snapshot = () => JSON.stringify(settings)
const canUndo = computed(() => historyIndex.value > 0)
const canRedo = computed(() => historyIndex.value < history.value.length - 1)

const commit = () => {
  const current = snapshot()
  if (history.value[historyIndex.value] === current) return
  history.value = [...history.value.slice(0, historyIndex.value + 1), current]
  historyIndex.value = history.value.length - 1
}

const restore = (json: string) => Object.assign(settings, JSON.parse(json) as IPhotoEditSettings)
const undo = () => {
  if (!canUndo.value) return
  historyIndex.value--
  restore(history.value[historyIndex.value]!)
}
const redo = () => {
  if (!canRedo.value) return
  historyIndex.value++
  restore(history.value[historyIndex.value]!)
}

const isCurrentIdentity = computed(() => isIdentity(settings))
const isDirty = computed(() => isReady.value && snapshot() !== initialSnapshot)

// --- Géométrie ---
const frame = computed(() => frameSize(sourceSize.width, sourceSize.height, settings.rotation))
const currentRatio = computed(() => aspectRatio(settings.aspect, frame.value.width, frame.value.height))

const setAspect = (id: AspectId) => {
  settings.aspect = id
  settings.crop = centeredCrop(aspectRatio(id, frame.value.width, frame.value.height), frame.value.width, frame.value.height)
  commit()
}

const rotateBy = (direction: 1 | -1) => {
  settings.rotation = (((settings.rotation + direction) % 4) + 4) % 4 as IPhotoEditSettings['rotation']
  // Cadre retourné : recadrage repris au centre, au même format.
  const f = frameSize(sourceSize.width, sourceSize.height, settings.rotation)
  settings.crop = centeredCrop(aspectRatio(settings.aspect, f.width, f.height), f.width, f.height)
  commit()
}

const flip = (axis: 'h' | 'v') => {
  // Le cadre suit l'image retournée.
  if (axis === 'h') {
    settings.flipH = !settings.flipH
    settings.crop = { ...settings.crop, x: 1 - settings.crop.x - settings.crop.w }
  } else {
    settings.flipV = !settings.flipV
    settings.crop = { ...settings.crop, y: 1 - settings.crop.y - settings.crop.h }
  }
  commit()
}

const setStraighten = (value: number, commitNow = false) => {
  settings.straighten = Math.round(value * 2) / 2
  if (commitNow) commit()
}
const onStraightenEnd = () => {
  straightening.value = false
  commit()
}
const formatDegrees = (v: number) => `${v > 0 ? '+' : ''}${v.toLocaleString('fr-FR')}°`

const resetGeometry = () => {
  const d = defaultSettings()
  Object.assign(settings, { rotation: d.rotation, flipH: d.flipH, flipV: d.flipV, straighten: d.straighten, aspect: d.aspect, crop: d.crop })
  commit()
}

// --- Réglages ---
const toolValue = (key: AdjustmentKey) => Math.round(settings.adjust[key] * 100)
const setTool = (key: AdjustmentKey, value: number) => {
  settings.adjust[key] = value / 100
}
const resetTool = (key: AdjustmentKey) => {
  settings.adjust[key] = 0
  commit()
}

// --- Filtres ---
const filterOptions = computed(() => [{ id: null as string | null, label: 'Aucun' }, ...PHOTO_FILTERS.map((f) => ({ id: f.id as string | null, label: f.label }))])
const selectFilter = (id: string | null) => {
  if (settings.filter.id === id) return
  settings.filter = { id, intensity: 1 }
  commit()
}

const resetAll = () => {
  Object.assign(settings, defaultSettings())
  commit()
}

// --- Rendu de l'aperçu ---
const displayAspect = computed(() => {
  if (showOriginal.value) return sourceSize.width / sourceSize.height
  if (tab.value === 'crop') return frame.value.width / frame.value.height
  const out = outputSize(settings, sourceSize.width, sourceSize.height)
  return out.width / out.height
})

// Image ajustée dans la zone disponible (marge autour pour attraper les coins du cadre).
const canvasBox = computed(() => {
  const margin = tab.value === 'crop' ? 28 : 16
  const maxW = Math.max(1, stageSize.width - margin * 2)
  const maxH = Math.max(1, stageSize.height - margin * 2)
  const ratio = displayAspect.value
  const width = Math.min(maxW, maxH * ratio)
  return { width, height: width / ratio }
})
const canvasBoxStyle = computed(() => ({ width: `${canvasBox.value.width}px`, height: `${canvasBox.value.height}px` }))

let rafId = 0
const scheduleRender = () => {
  if (!renderer || !isReady.value) return
  cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    if (!renderer) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    renderer.render(settings, Math.max(1, Math.round(canvasBox.value.width * dpr)), Math.max(1, Math.round(canvasBox.value.height * dpr)), {
      fullFrame: tab.value === 'crop',
      original: showOriginal.value,
      params: renderParams(settings)
    })
  })
}

watch([() => snapshot(), tab, showOriginal, canvasBox], scheduleRender)

// Vignettes des filtres : l'image actuelle (cadrage et réglages compris) avec chaque filtre.
let thumbsTimer: ReturnType<typeof setTimeout> | undefined
const renderFilterThumbs = () => {
  if (!exportRenderer || !isReady.value) return
  const out = outputSize(settings, sourceSize.width, sourceSize.height)
  const scale = 160 / Math.max(out.width, out.height)
  const w = Math.max(1, Math.round(out.width * scale))
  const h = Math.max(1, Math.round(out.height * scale))
  const thumbs: Record<string, string> = {}
  for (const option of filterOptions.value) {
    const filter = PHOTO_FILTERS.find((f) => f.id === option.id) ?? null
    exportRenderer.render(settings, w, h, { params: renderParams(settings, filter) })
    thumbs[option.id ?? 'none'] = exportRenderer.canvas.toDataURL('image/jpeg', 0.8)
  }
  filterThumbs.value = thumbs
}
// Recalculées seulement pour l'onglet Filtres, et pas à chaque cran de curseur.
watch(
  [tab, () => JSON.stringify({ ...settings, filter: null })],
  () => {
    if (tab.value !== 'filters') return
    clearTimeout(thumbsTimer)
    thumbsTimer = setTimeout(renderFilterThumbs, 150)
  }
)

// --- Fermeture, enregistrement ---
const requestClose = () => {
  if (isBusy.value) return
  if (!isDirty.value) {
    close()
    return
  }
  confirmState.value = {
    title: 'Abandonner les modifications ?',
    text: 'Les retouches non enregistrées seront perdues.',
    confirmLabel: 'Abandonner',
    onConfirm: () => {
      confirmState.value = null
      close()
    }
  }
}

const finish = (result: IPhotoEditResult, message: string) => {
  props.onSaved?.(result)
  toast.displaySuccess({ message })
  close()
}

const revert = async () => {
  confirmState.value = null
  if (!props.photo.dbId) return
  reverting.value = true
  try {
    finish(await revertPhotoEdit(props.photo.dbId), 'Photo d’origine rétablie')
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    reverting.value = false
  }
}

const askRevert = () => {
  confirmState.value = {
    title: "Rétablir l'original ?",
    text: 'La photo redeviendra telle que vous l’aviez ajoutée, et toutes ses retouches seront supprimées.',
    confirmLabel: 'Rétablir',
    onConfirm: revert
  }
}

const save = async () => {
  if (!props.photo.dbId || !exportRenderer || isBusy.value) return
  if (isCurrentIdentity.value) {
    // Plus aucune retouche : revient à l'original (ou rien à faire).
    if (isEdited.value) await revert()
    else close()
    return
  }
  if (!isDirty.value) {
    close()
    return
  }
  saving.value = true
  try {
    const out = outputSize(settings, sourceSize.width, sourceSize.height)
    exportRenderer.render(settings, out.width, out.height, { params: renderParams(settings) })
    const blob = await exportRenderer.toBlob('image/jpeg', 0.95)
    finish(await savePhotoEdit(props.photo.dbId, blob, JSON.parse(snapshot())), 'Photo retouchée')
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    saving.value = false
  }
}

// --- Clavier (PC) ---
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    if (confirmState.value) confirmState.value = null
    else requestClose()
    return
  }
  const key = event.key.toLowerCase()
  if (!(event.ctrlKey || event.metaKey) || (key !== 'z' && key !== 'y')) return
  event.preventDefault()
  if (key === 'y' || event.shiftKey) redo()
  else undo()
}

// --- Chargement ---
const loadImage = (blob: Blob) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    sourceUrl = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image illisible'))
    img.src = sourceUrl
  })

let resizeObserver: ResizeObserver | undefined

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  if (stageRef.value) {
    resizeObserver = new ResizeObserver(([entry]) => {
      stageSize.width = entry!.contentRect.width
      stageSize.height = entry!.contentRect.height
    })
    resizeObserver.observe(stageRef.value)
  }
  if (!props.photo.dbId) {
    loadError.value = 'Cette photo ne peut pas être retouchée.'
    return
  }
  try {
    renderer = new PhotoEditRenderer(canvasRef.value!)
    exportRenderer = new PhotoEditRenderer(document.createElement('canvas'), { preserveDrawingBuffer: true })
  } catch {
    loadError.value = 'Votre navigateur ne permet pas de retoucher les photos.'
    return
  }
  try {
    const [info, blob] = await Promise.all([getPhotoEdit(props.photo.dbId), getPhotoEditSource(props.photo.dbId)])
    const img = await loadImage(blob)
    renderer.setSource(img)
    exportRenderer.setSource(img)
    sourceSize.width = img.naturalWidth
    sourceSize.height = img.naturalHeight
    isEdited.value = info.isEdited
    Object.assign(settings, normalizeSettings(info.settings))
    initialSnapshot = snapshot()
    history.value = [initialSnapshot]
    historyIndex.value = 0
    isReady.value = true
    scheduleRender()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : 'Impossible de charger la photo.'
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  resizeObserver?.disconnect()
  cancelAnimationFrame(rafId)
  clearTimeout(thumbsTimer)
  renderer?.dispose()
  exportRenderer?.dispose()
  if (sourceUrl) URL.revokeObjectURL(sourceUrl)
})
</script>

<style scoped>
.photo-editor {
  --pe-bg: #0e0e0e;
  --pe-panel: #181818;
  --pe-border: rgba(255, 255, 255, 0.08);
  --pe-muted: rgba(255, 255, 255, 0.6);
  --pe-accent: #a8d08d;
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--pe-bg);
  color: #fff;
  user-select: none;
  -webkit-user-select: none;
}

/* Boutons sans le style par défaut du navigateur (fond gris, bordure) ; spécificité nulle via
   :where(), pour que chaque classe ci-dessous l'emporte. */
:where(.photo-editor button) {
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

:where(.photo-editor button:disabled) {
  cursor: default;
}

/* ---------- Barre du haut ---------- */
.pe-topbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 56px;
  padding: env(safe-area-inset-top) 8px 0;
  border-bottom: 1px solid var(--pe-border);
}

.pe-topbar__title {
  flex: 1;
  font-weight: 700;
  font-size: 1rem;
}

.pe-topbar__actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.pe-icon-btn {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  -webkit-tap-highlight-color: transparent;
}

.pe-icon-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.08);
}

.pe-icon-btn:disabled {
  opacity: 0.35;
}

.pe-save-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--pe-accent);
  color: #14200e;
  font-weight: 700;
  font-size: 0.875rem;
}

.pe-save-btn:disabled {
  opacity: 0.5;
}

/* ---------- Zone de la photo ---------- */
.pe-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.pe-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
}

.pe-canvas-box {
  position: relative;
}

.pe-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.pe-stage__overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-align: center;
  padding: 24px;
}

.pe-stage__overlay--error {
  color: var(--pe-muted);
}

.pe-compare {
  position: absolute;
  left: 12px;
  bottom: 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(6px);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  touch-action: none;
  -webkit-touch-callout: none;
}

.pe-compare--active {
  background: #fff;
  color: #000;
}

/* ---------- Panneau d'outils ---------- */
.pe-panel {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--pe-panel);
  border-top: 1px solid var(--pe-border);
  padding-bottom: env(safe-area-inset-bottom);
}

.pe-tab-content {
  padding: 12px 16px 6px;
  min-height: 150px;
}

.pe-tabs {
  display: flex;
  border-top: 1px solid var(--pe-border);
}

.pe-tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 4px 10px;
  color: var(--pe-muted);
  font-size: 0.72rem;
  font-weight: 600;
  -webkit-tap-highlight-color: transparent;
}

.pe-tab--active {
  color: var(--pe-accent);
}

.pe-chips {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 10px;
}

.pe-chip {
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #fff;
  font-size: 0.8rem;
  font-weight: 600;
}

.pe-chip--active {
  background: #fff;
  border-color: #fff;
  color: #000;
}

.pe-tools-row {
  display: flex;
  justify-content: space-between;
  gap: 4px;
  padding: 2px 0 8px;
}

.pe-tools-row--scroll {
  overflow-x: auto;
  scrollbar-width: none;
  justify-content: flex-start;
  gap: 6px;
}

.pe-tools-row--scroll::-webkit-scrollbar,
.pe-chips::-webkit-scrollbar,
.pe-filters::-webkit-scrollbar {
  display: none;
}

.pe-tool {
  flex-shrink: 0;
  min-width: 62px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 4px;
  border-radius: 12px;
  color: var(--pe-muted);
  font-size: 0.68rem;
  font-weight: 600;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
}

.pe-tool:active {
  background: rgba(255, 255, 255, 0.08);
}

.pe-tool--active {
  color: #fff;
}

.pe-tool--active .v-icon {
  color: var(--pe-accent);
}

.pe-tool__icon {
  position: relative;
  display: grid;
  place-items: center;
}

.pe-tool__dot {
  position: absolute;
  top: -2px;
  right: -6px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pe-accent);
}

.pe-slider-block {
  padding: 2px 4px;
}

.pe-slider-block--hidden {
  opacity: 0.35;
}

.pe-slider-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.82rem;
  font-weight: 600;
}

.pe-slider-value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--pe-muted);
  font-variant-numeric: tabular-nums;
}

.pe-reset-dot {
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}

.pe-group + .pe-group {
  margin-top: 14px;
}

.pe-group__title {
  margin-bottom: 4px;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pe-muted);
}

/* ---------- Filtres ---------- */
.pe-filters {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 6px 0 4px;
}

.pe-filter {
  flex-shrink: 0;
  width: 68px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  color: var(--pe-muted);
  font-size: 0.68rem;
  font-weight: 600;
  -webkit-tap-highlight-color: transparent;
}

.pe-filter__thumb {
  width: 64px;
  height: 64px;
  border-radius: 12px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid transparent;
}

.pe-filter__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pe-filter--active {
  color: #fff;
}

.pe-filter--active .pe-filter__thumb {
  border-color: var(--pe-accent);
}

.pe-filter__label {
  white-space: nowrap;
}

/* ---------- PC : photo à gauche, panneau à droite ---------- */
.photo-editor--desktop .pe-body {
  flex-direction: row;
}

.photo-editor--desktop .pe-panel {
  width: 340px;
  border-top: none;
  border-left: 1px solid var(--pe-border);
}

.photo-editor--desktop .pe-tabs {
  order: -1;
  border-top: none;
  border-bottom: 1px solid var(--pe-border);
}

.photo-editor--desktop .pe-tab {
  flex-direction: row;
  justify-content: center;
  gap: 6px;
  padding: 14px 4px;
  font-size: 0.8rem;
}

.photo-editor--desktop .pe-tab-content {
  flex: 1;
  overflow-y: auto;
  padding: 18px 20px;
}

.photo-editor--desktop .pe-chips {
  flex-wrap: wrap;
}

.photo-editor--desktop .pe-tools-row {
  flex-wrap: wrap;
  justify-content: flex-start;
  margin: 8px 0;
}

.photo-editor--desktop .pe-filters {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 12px;
}

.photo-editor--desktop .pe-filter {
  width: auto;
}

.photo-editor--desktop .pe-filter__thumb {
  width: 100%;
  height: auto;
  aspect-ratio: 1;
}

/* ---------- Confirmation ---------- */
.pe-confirm {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.6);
}

.pe-confirm__card {
  width: min(360px, 100%);
  padding: 20px;
  border-radius: 18px;
  background: #222;
}

.pe-confirm__title {
  font-weight: 700;
  font-size: 1.05rem;
}

.pe-confirm__text {
  margin-top: 6px;
  font-size: 0.875rem;
  color: var(--pe-muted);
}

.pe-confirm__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 18px;
}

.pe-confirm__btn {
  padding: 8px 14px;
  border-radius: 999px;
  font-weight: 600;
  font-size: 0.875rem;
  color: #fff;
}

.pe-confirm__btn--danger {
  background: #fff;
  color: #000;
}
</style>

<style>
/* Menu « Plus d'options » (téléporté hors du composant) : même thème sombre que l'éditeur. */
.pe-menu {
  display: flex;
  flex-direction: column;
  min-width: 220px;
  padding: 6px;
  border-radius: 14px;
  background: #262626;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
}

.pe-menu__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background: none;
  color: #fff;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.pe-menu__item:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
}

.pe-menu__item:disabled {
  color: rgba(255, 255, 255, 0.38);
  cursor: default;
}
</style>
