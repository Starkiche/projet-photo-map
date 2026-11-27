<template>
  <!-- Fichiers choisis avant l'envoi (création d'album, ajout à un album, envoi depuis le téléphone) :
       petites miniatures fabriquées à la demande (useFileThumbnails.ts), jamais l'image d'origine. -->
  <div class="upload-grid">
    <div
      v-for="file in files"
      :key="keyOf(file)"
      :ref="(el) => track(el as Element | null, file)"
      class="upload-grid__tile"
      :class="statusOf ? `upload-grid__tile--${statusOf(file) ?? 'pending'}` : undefined"
    >
      <img v-if="thumbnails.urls.get(file)" :src="thumbnails.urls.get(file)!" :alt="file.name" decoding="async" />
      <span v-else-if="!file.type.startsWith('image/') || thumbnails.urls.get(file) === null" class="upload-grid__tile-fallback">
        <v-icon :icon="file.type.startsWith('video/') ? mdiVideoOutline : mdiImageOutline" size="20" />
        <small>{{ file.name }}</small>
      </span>
      <PmIconBtn
        v-if="removable"
        class="upload-grid__tile-remove"
        :icon="mdiClose"
        :label="`Retirer ${file.name}`"
        size="sm"
        variant="frost"
        @click="emit('remove', file)"
      />
      <span v-else-if="statusOf" class="upload-grid__tile-status">
        <v-progress-circular v-if="statusOf(file) === 'uploading'" indeterminate size="18" width="2" color="white" />
        <v-icon v-else-if="statusOf(file) === 'done'" :icon="mdiCheck" size="16" />
        <v-icon v-else-if="statusOf(file) === 'failed'" :icon="mdiAlertCircleOutline" size="16" />
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import type { FileThumbnails } from '@/composables/photos/useFileThumbnails'
import { mdiAlertCircleOutline, mdiCheck, mdiClose, mdiImageOutline, mdiVideoOutline } from '@mdi/js'
import { onBeforeUnmount } from 'vue'

const props = defineProps<{
  files: File[]
  thumbnails: FileThumbnails
  // Croix sur chaque tuile (avant l'envoi) ; sinon le statut de l'envoi, si fourni.
  removable?: boolean
  statusOf?: (file: File) => 'pending' | 'uploading' | 'done' | 'failed' | undefined
}>()
const emit = defineEmits<{ remove: [file: File] }>()

// Clé stable par fichier (l'index change quand on en retire un).
const keys = new WeakMap<File, number>()
let nextKey = 1
const keyOf = (file: File) => {
  let key = keys.get(file)
  if (key === undefined) {
    key = nextKey++
    keys.set(file, key)
  }
  return key
}

// Miniature demandée quand la tuile approche de l'écran (marge d'un écran environ), abandonnée si
// elle en ressort avant son tour.
const fileOfEl = new Map<Element, File>()
const elOfFile = new Map<File, Element>()
const observer =
  typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const file = fileOfEl.get(entry.target)
            if (!file) continue
            if (entry.isIntersecting) props.thumbnails.request(file)
            else props.thumbnails.postpone(file)
          }
        },
        { rootMargin: '400px 0px' }
      )
    : null

const track = (el: Element | null, file: File) => {
  if (el) {
    if (elOfFile.get(file) === el) return
    fileOfEl.set(el, file)
    elOfFile.set(file, el)
    if (observer) observer.observe(el)
    else props.thumbnails.request(file)
    return
  }
  const previous = elOfFile.get(file)
  if (!previous) return
  observer?.unobserve(previous)
  fileOfEl.delete(previous)
  elOfFile.delete(file)
}

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.upload-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 6px;
}

.upload-grid__tile {
  position: relative;
  overflow: hidden;
  aspect-ratio: 1;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.upload-grid__tile img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.upload-grid__tile-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 100%;
  padding: 6px;
  text-align: center;
}

.upload-grid__tile-fallback small {
  overflow: hidden;
  width: 100%;
  font-size: var(--pm-text-2xs);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.upload-grid__tile-remove {
  position: absolute;
  top: 4px;
  right: 4px;
}

.upload-grid__tile-status {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  color: rgb(var(--v-theme-pmWhite));
}

.upload-grid__tile--pending .upload-grid__tile-status {
  display: none;
}

.upload-grid__tile--pending img,
.upload-grid__tile--uploading img {
  opacity: var(--pm-alpha-60);
}

.upload-grid__tile--done .upload-grid__tile-status {
  background: rgb(var(--v-theme-success));
}

.upload-grid__tile--failed {
  outline: 2px solid rgb(var(--v-theme-error));
  outline-offset: -2px;
}

.upload-grid__tile--failed .upload-grid__tile-status {
  background: rgb(var(--v-theme-error));
}

@media (max-width: 559px) {
  .upload-grid {
    grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  }
}
</style>
