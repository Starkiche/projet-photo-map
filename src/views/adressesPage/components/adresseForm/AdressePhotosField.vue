<template>
  <!-- Photo principale en grand (aperçu, « Changer », « Retirer »), puis les photos supplémentaires en
       vignettes avec une tuile « + ». Chaque zone accepte un clic, un glisser-déposer ou un collage.
       En modification, les photos déjà en ligne (`*Src`) s'affichent comme les nouvelles. -->
  <div class="photos-field" :class="{ 'photos-field--disabled': disabled }">
    <input aria-label="Choisir la photo principale" ref="mainInputRef" type="file" accept="image/*" hidden @change="onMainSelect" />
    <input aria-label="Ajouter des photos" ref="extraInputRef" type="file" accept="image/*" multiple hidden @change="onExtraSelect" />

    <div class="photos-field__label">Photo principale</div>
    <!-- Zone de dépôt / collage en plus des boutons « Changer » et « Retirer » qu'elle contient. -->
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <div
      v-if="mainPreview"
      class="photos-field__cover"
      :class="{ 'photos-field__cover--dragging': mainDragging }"
      tabindex="0"
      @dragover.prevent="!disabled && (mainDragging = true)"
      @dragleave.prevent="mainDragging = false"
      @drop.prevent="onMainDrop"
      @paste.prevent="onMainPaste"
    >
      <img :src="mainPreview" alt="" />
      <div class="photos-field__cover-actions">
        <button type="button" class="photos-field__chip-btn" :disabled="disabled" @click="mainInputRef?.click()">
          <v-icon :icon="mdiSwapHorizontal" size="16" />
          Changer
        </button>
        <button
          type="button"
          class="photos-field__chip-btn"
          :disabled="disabled"
          aria-label="Retirer la photo principale"
          @click="removeMain"
        >
          <v-icon :icon="mdiTrashCanOutline" size="16" />
        </button>
      </div>
    </div>
    <button
      v-else
      type="button"
      class="photos-field__drop photos-field__drop--cover"
      :class="{ 'photos-field__drop--dragging': mainDragging }"
      :disabled="disabled"
      @click="mainInputRef?.click()"
      @dragover.prevent="!disabled && (mainDragging = true)"
      @dragleave.prevent="mainDragging = false"
      @drop.prevent="onMainDrop"
      @paste.prevent="onMainPaste"
    >
      <span class="photos-field__drop-icon"><v-icon :icon="mdiImagePlusOutline" size="24" /></span>
      <span class="photos-field__drop-title">Ajouter la photo principale</span>
      <span class="photos-field__drop-hint">Cliquez, glissez ou collez une image</span>
    </button>

    <div class="photos-field__label mt-4">
      Photos supplémentaires
      <span v-if="extraCount" class="photos-field__count">{{ extraCount }}</span>
    </div>
    <div class="photos-field__grid">
      <div v-for="(src, index) in additionalPicsSrc" :key="src" class="photos-field__thumb">
        <img :src="src" alt="" />
        <button
          type="button"
          class="photos-field__thumb-remove"
          :disabled="disabled"
          aria-label="Retirer"
          @click="removeExistingExtra(index)"
        >
          <v-icon :icon="mdiClose" size="14" />
        </button>
      </div>
      <div v-for="(file, index) in additionalPics" :key="previewOf(file)" class="photos-field__thumb">
        <img :src="previewOf(file)" alt="" />
        <button
          type="button"
          class="photos-field__thumb-remove"
          :disabled="disabled"
          aria-label="Retirer"
          @click="removeNewExtra(index)"
        >
          <v-icon :icon="mdiClose" size="14" />
        </button>
      </div>
      <button
        type="button"
        class="photos-field__drop photos-field__drop--thumb"
        :class="{ 'photos-field__drop--dragging': extraDragging }"
        :disabled="disabled"
        aria-label="Ajouter des photos"
        @click="extraInputRef?.click()"
        @dragover.prevent="!disabled && (extraDragging = true)"
        @dragleave.prevent="extraDragging = false"
        @drop.prevent="onExtraDrop"
        @paste.prevent="onExtraPaste"
      >
        <v-icon :icon="mdiPlus" size="24" />
        <span>Ajouter</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { mdiClose, mdiImagePlusOutline, mdiPlus, mdiSwapHorizontal, mdiTrashCanOutline } from '@mdi/js'
import { computed, onBeforeUnmount, ref } from 'vue'

const props = defineProps<{ disabled?: boolean }>()

// Nouvelle photo principale / nouvelles photos supplémentaires (fichiers à envoyer).
const mainPic = defineModel<File | null>('mainPic', { required: true })
const additionalPics = defineModel<File[]>('additionalPics', { required: true })
// Photos déjà en ligne (modification seulement) : celles qu'on garde.
const mainPicSrc = defineModel<string>('mainPicSrc', { default: '' })
const additionalPicsSrc = defineModel<string[]>('additionalPicsSrc', { default: () => [] })

const mainInputRef = ref<HTMLInputElement>()
const extraInputRef = ref<HTMLInputElement>()
const mainDragging = ref(false)
const extraDragging = ref(false)

// Aperçus des fichiers choisis, libérés à la fermeture.
const previews = new Map<File, string>()
const previewOf = (file: File) => {
  let url = previews.get(file)
  if (!url) {
    url = URL.createObjectURL(file)
    previews.set(file, url)
  }
  return url
}
onBeforeUnmount(() => previews.forEach((url) => URL.revokeObjectURL(url)))

const mainPreview = computed(() => (mainPic.value ? previewOf(mainPic.value) : mainPicSrc.value))
const extraCount = computed(() => additionalPicsSrc.value.length + additionalPics.value.length)

// Type vide : certains formats (HEIC…) ne sont pas reconnus par le navigateur, on les laisse passer.
const images = (files?: FileList | null) =>
  Array.from(files ?? []).filter((file) => !file.type || file.type.startsWith('image/'))

// Une nouvelle photo principale remplace celle en ligne.
const setMain = (file?: File) => {
  if (!file || props.disabled) return
  mainPic.value = file
  mainPicSrc.value = ''
}
const removeMain = () => {
  mainPic.value = null
  mainPicSrc.value = ''
}
const addExtras = (files: File[]) => {
  if (files.length && !props.disabled) additionalPics.value = [...additionalPics.value, ...files]
}
const removeExistingExtra = (index: number) => {
  additionalPicsSrc.value = additionalPicsSrc.value.filter((_, i) => i !== index)
}
const removeNewExtra = (index: number) => {
  additionalPics.value = additionalPics.value.filter((_, i) => i !== index)
}

const onMainSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  setMain(images(input.files)[0])
  input.value = ''
}
const onMainDrop = (event: DragEvent) => {
  mainDragging.value = false
  setMain(images(event.dataTransfer?.files)[0])
}
const onMainPaste = (event: ClipboardEvent) => setMain(images(event.clipboardData?.files)[0])

const onExtraSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  addExtras(images(input.files))
  input.value = ''
}
const onExtraDrop = (event: DragEvent) => {
  extraDragging.value = false
  addExtras(images(event.dataTransfer?.files))
}
const onExtraPaste = (event: ClipboardEvent) => addExtras(images(event.clipboardData?.files))
</script>

<style scoped>
.photos-field__label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.photos-field__count {
  min-width: 20px;
  padding: 0 6px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  line-height: 20px;
  text-align: center;
}

/* ---------- Photo principale ---------- */
.photos-field__cover {
  position: relative;
  aspect-ratio: 16 / 9;
  max-height: 260px;
  width: 100%;
  border-radius: var(--pm-radius-lg);
  overflow: hidden;
  background: rgb(var(--v-theme-pmBlack));
  outline: none;
  box-shadow: var(--pm-shadow-lg);
}

.photos-field__cover--dragging {
  box-shadow: var(--pm-ring-focus);
}

.photos-field__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photos-field__cover-actions {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: flex;
  gap: 6px;
}

.photos-field__chip-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  backdrop-filter: blur(6px);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.photos-field__chip-btn:hover:not(:disabled) {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-90));
}

/* ---------- Zones d'ajout ---------- */
.photos-field__drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  border: 2px dashed rgba(var(--v-border-color), 0.25);
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.photos-field__drop:hover:not(:disabled),
.photos-field__drop:focus-visible,
.photos-field__drop--dragging {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  color: rgb(var(--v-theme-primaryText));
}

.photos-field__drop--cover {
  padding: 26px 16px;
}

.photos-field__drop-icon {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  margin-bottom: 4px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.photos-field__drop-title {
  font-size: var(--pm-text-md);
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
}

.photos-field__drop-hint {
  font-size: var(--pm-text-xs);
}

/* ---------- Photos supplémentaires ---------- */
.photos-field__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 8px;
}

.photos-field__thumb {
  position: relative;
  aspect-ratio: 1;
  border-radius: var(--pm-radius-md);
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.photos-field__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photos-field__thumb-remove {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  color: rgb(var(--v-theme-pmWhite));
  cursor: pointer;
}

.photos-field__drop--thumb {
  aspect-ratio: 1;
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

.photos-field--disabled {
  opacity: var(--pm-alpha-60);
}

.photos-field button:disabled {
  cursor: not-allowed;
}
</style>
