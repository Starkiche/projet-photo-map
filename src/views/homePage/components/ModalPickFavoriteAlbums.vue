<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="pick-albums">
        <div class="d-flex align-center justify-space-between mb-1">
          <div class="pm-text-xl font-weight-medium font-weight-bold">Albums préférés</div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>
        <p class="pick-albums__hint">
          Choisissez jusqu'à {{ MAX_FAVORITE_ALBUMS }} albums, dans l'ordre où ils s'afficheront sur votre profil.
        </p>

        <v-text-field
          v-if="albums.length > 6"
          v-model="search"
          :prepend-inner-icon="mdiMagnify"
          placeholder="Rechercher un album"
          density="compact"
          variant="solo-filled"
          rounded="pill"
          flat
          clearable
          hide-details
          class="mb-3"
        />

        <div v-if="filtered.length" class="pick-albums__grid">
          <button
            v-for="album in filtered"
            :key="album.id"
            type="button"
            class="pick-albums__item"
            :class="{ 'pick-albums__item--selected': rankOf(album) > 0 }"
            :disabled="rankOf(album) === 0 && selected.length >= MAX_FAVORITE_ALBUMS"
            @click="toggle(album)"
          >
            <span class="pick-albums__cover">
              <img :src="album.coverThumb || album.picture" :alt="album.title" loading="lazy" />
              <span v-if="rankOf(album)" class="pick-albums__rank">{{ rankOf(album) }}</span>
              <span v-if="album.visibility && album.visibility !== 'public'" class="pick-albums__lock" title="Visible seulement par les personnes autorisées">
                <v-icon :icon="mdiLockOutline" size="14" />
              </span>
            </span>
            <span class="pick-albums__title">{{ album.title }}</span>
          </button>
        </div>

        <div v-else class="text-center py-6 text-medium-emphasis pm-text-xs">
          {{ albums.length ? 'Aucun album ne correspond à la recherche.' : "Vous n'avez pas encore d'album." }}
        </div>

        <!-- Un album non public reste épinglé, mais seuls ceux qui ont le droit de le voir le verront. -->
        <p v-if="selectedHasRestricted" class="pick-albums__note">
          Un album privé ou réservé à vos abonnés n'apparaît sur votre profil que pour les personnes qui peuvent le voir.
        </p>

        <div class="d-flex justify-end ga-2 mt-4">
          <PmBtn variant="text" text="Annuler" :disabled="isSaving" @click="close()" />
          <PmBtn text="Enregistrer" :loading="isSaving" @click="save()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import { usersService } from '@/services/usersService'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiClose, mdiLockOutline, mdiMagnify } from '@mdi/js'
import { computed, ref } from 'vue'
import { MAX_FAVORITE_ALBUMS } from '../helpers/favoriteAlbums'

// Choix des albums préférés du profil (HomeFavoriteAlbums.vue) parmi ses propres albums. Tout est
// enregistré d'un coup ; `onSaved` reçoit les ids dans l'ordre choisi.
const props = defineProps<{ albums: IVoyage[]; initialIds: number[]; onSaved: (ids: number[]) => void }>()

const { close } = useModalStore()
const toast = useToast()

const search = ref<string | null>('')
const selected = ref<number[]>([...props.initialIds])
const isSaving = ref(false)

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const filtered = computed(() => {
  const q = normalize((search.value ?? '').trim())
  if (!q) return props.albums
  return props.albums.filter((album) => normalize(album.title).includes(q))
})

// Rang de l'album dans la sélection (1, 2, 3), 0 s'il n'est pas choisi.
const rankOf = (album: IVoyage) => selected.value.indexOf(album.id) + 1

const toggle = (album: IVoyage) => {
  if (rankOf(album)) selected.value = selected.value.filter((id) => id !== album.id)
  else if (selected.value.length < MAX_FAVORITE_ALBUMS) selected.value = [...selected.value, album.id]
}

const selectedHasRestricted = computed(() =>
  props.albums.some((album) => selected.value.includes(album.id) && album.visibility && album.visibility !== 'public')
)

const save = async () => {
  isSaving.value = true
  try {
    await usersService.setFavoriteAlbums(selected.value)
    props.onSaved(selected.value)
    toast.displaySuccess({ message: 'Albums préférés enregistrés.', hideCloseButton: true })
    close()
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : "Erreur lors de l'enregistrement" })
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.pick-albums {
  width: 560px;
  max-width: 100%;
  padding: 20px 20px 24px;
}

.pick-albums__hint {
  margin: 0 0 14px;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.pick-albums__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  max-height: 55vh;
  overflow-y: auto;
  padding: 2px;
}

.pick-albums__item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  text-align: left;
}

.pick-albums__item:disabled {
  opacity: var(--pm-alpha-50);
  cursor: not-allowed;
}

.pick-albums__cover {
  position: relative;
  display: block;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  outline: 3px solid transparent;
  outline-offset: -3px;
  transition: outline-color 0.15s ease;
}

.pick-albums__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pick-albums__item--selected .pick-albums__cover {
  outline-color: rgb(var(--v-theme-primary));
}

/* Numéro d'ordre de l'album choisi. */
.pick-albums__rank {
  position: absolute;
  top: 8px;
  left: 8px;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-md);
  font-weight: 800;
  box-shadow: var(--pm-shadow-strong);
}

.pick-albums__lock {
  position: absolute;
  top: 8px;
  right: 8px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  color: rgb(var(--v-theme-pmWhite));
}

.pick-albums__title {
  overflow: hidden;
  font-size: var(--pm-text-md);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pick-albums__note {
  margin: 12px 0 0;
  font-size: var(--pm-text-sm);
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

@media (max-width: 600px) {
  .pick-albums__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
