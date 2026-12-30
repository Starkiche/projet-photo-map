<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="pick-cover">
        <div class="d-flex align-center justify-space-between mb-1">
          <div class="pm-text-xl font-weight-medium font-weight-bold">Photo de couverture</div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>
        <div class="pm-text-xs text-medium-emphasis mb-3">Choisissez une photo de l'album.</div>
        <div v-if="coverRuleNote" class="d-flex align-center ga-2 pm-text-xs text-medium-emphasis mb-3">
          <v-icon :icon="mdiLockOutline" size="16" />
          {{ coverRuleNote }}
        </div>

        <!-- Une vidéo ne peut pas être la couverture (1re version). -->
        <div v-if="photos.length" class="pick-cover__grid">
          <button
            v-for="photo in photos.filter((p) => p.type !== 'video')"
            :key="photo.dbId ?? photo.id"
            type="button"
            class="pick-cover__tile"
            :class="{ 'pick-cover__tile--current': photo.isMain, 'pick-cover__tile--locked': !canBeCover(photo) }"
            :disabled="savingId !== null || !canBeCover(photo)"
            :aria-label="
              photo.isMain
                ? 'Couverture actuelle'
                : !canBeCover(photo)
                  ? `${photo.title || 'Cette photo'} : visibilité trop restreinte pour la couverture`
                  : `Choisir ${photo.title || 'cette photo'} comme couverture`
            "
            @click="pick(photo)"
          >
            <img
              :src="photo.gridThumb || photo.thumb || photo.url || photo.full"
              :alt="photo.title"
              loading="lazy"
              class="pick-cover__img"
            />
            <span v-if="!canBeCover(photo)" class="pick-cover__lock">
              <v-icon :icon="mdiLockOutline" size="16" color="pmWhite" />
            </span>
            <span v-if="photo.isMain" class="pick-cover__badge">
              <v-icon :icon="mdiCheck" size="16" color="pmWhite" />
            </span>
            <span v-if="savingId === photo.id" class="pick-cover__saving">
              <v-progress-circular indeterminate size="24" width="2" color="pmWhite" />
            </span>
          </button>
        </div>

        <div v-else class="text-center py-6 text-medium-emphasis pm-text-xs">
          Cet album ne contient pas encore de photo.
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import { modifyPhotoEndpoint } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import { mdiCheck, mdiClose, mdiLockOutline } from '@mdi/js'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { computed, ref } from 'vue'

// Choix de la couverture d'un album parmi ses photos (appui sur la couverture, page détail d'un
// album). La page se met à jour via PHOTO_UPDATED (isMain), comme depuis "Informations" (ModalEditPhoto.vue).
// La couverture doit être aussi ouverte que l'album (même règle que le serveur, canBeAlbumCover dans
// lib/photoVisibility.ts) : photo publique pour un album public, pas de photo privée pour un album abonnés.
const props = defineProps<{ photos: IPhoto[]; folder: string; albumVisibility?: IVoyage['visibility'] }>()

const { close } = useModalStore()
const toast = useToast()
const savingId = ref<number | null>(null)

const canBeCover = (photo: IPhoto) => {
  const visibility = photo.visibility ?? 'public'
  if (props.albumVisibility === 'public') return visibility === 'public'
  if (props.albumVisibility === 'followers') return visibility !== 'private'
  return true
}

const coverRuleNote = computed(() => {
  if (!props.photos.some((p) => p.type !== 'video' && !canBeCover(p))) return ''
  return props.albumVisibility === 'public'
    ? "L'album est public : seules ses photos publiques peuvent servir de couverture."
    : "L'album est réservé à vos abonnés : une photo privée ne peut pas servir de couverture."
})

const pick = async (photo: IPhoto) => {
  if (photo.isMain) {
    close()
    return
  }
  savingId.value = photo.id
  try {
    await modifyPhotoEndpoint(photo.id, props.folder, { isMain: true })
    bus.emit(EventBusName.PHOTO_UPDATED, { folder: props.folder, photo: { ...photo, isMain: true } })
    toast.displaySuccess({ message: 'Couverture mise à jour.', hideCloseButton: true })
    close()
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : 'Impossible de changer la couverture.' })
  } finally {
    savingId.value = null
  }
}
</script>

<style scoped>
.pick-cover {
  width: 560px;
  max-width: 100%;
  padding: 20px 20px 24px;
}

.pick-cover__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  max-height: 60vh;
  overflow-y: auto;
}

.pick-cover__tile {
  position: relative;
  aspect-ratio: 1;
  padding: 0;
  border: none;
  border-radius: var(--pm-radius-md);
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  appearance: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.pick-cover__tile:disabled {
  cursor: default;
}

.pick-cover__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.2s ease;
}

.pick-cover__tile:hover .pick-cover__img {
  transform: scale(1.04);
}

.pick-cover__tile--locked .pick-cover__img {
  opacity: var(--pm-alpha-35);
}

.pick-cover__tile--locked:hover .pick-cover__img {
  transform: none;
}

.pick-cover__lock {
  position: absolute;
  top: 6px;
  left: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.pick-cover__tile--current {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: -3px;
}

.pick-cover__badge {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}

.pick-cover__saving {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}
</style>
