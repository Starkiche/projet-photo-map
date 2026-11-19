<template>
  <BaseDialog :fullscreen="mobile" card-class="rounded-xl">
    <template #dialog-text>
      <div class="pick-photo">
        <!-- « Choisir dans mes albums » (photo de profil / couverture) : ses albums (leurs couvertures
             seulement), puis les photos de l'album choisi — jamais toute la photothèque d'un coup. -->
        <div class="pick-photo__head">
          <PmIconBtn :icon="mdiChevronLeft" label="Retour aux albums" class="pick-photo__back" v-if="album" @click="backToAlbums" />
          <div class="pick-photo__titles">
            <div class="pick-photo__title">{{ album ? album.title : 'Choisir dans mes albums' }}</div>
            <div class="pick-photo__sub">{{ SUBTITLES[kind] }}</div>
          </div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <div class="pick-photo__body">
          <div v-if="isLoading" class="d-flex justify-center py-10">
            <v-progress-circular indeterminate color="primary" />
          </div>

          <!-- Albums -->
          <template v-else-if="!album">
            <p v-if="!albums.length" class="pick-photo__empty">Vous n'avez pas encore d'album.</p>
            <div v-else class="pick-photo__albums">
              <button v-for="item in albums" :key="item.id" type="button" class="pick-photo__album" @click="openAlbum(item)">
                <img :src="item.coverThumb ?? item.picture" alt="" loading="lazy" decoding="async" />
                <span class="pick-photo__album-title">{{ item.title }}</span>
              </button>
            </div>
          </template>

          <!-- Photos de l'album -->
          <template v-else>
            <p v-if="!photos.length" class="pick-photo__empty">Aucune photo dans cet album.</p>
            <div v-else class="pick-photo__photos">
              <button
                v-for="photo in photos"
                :key="photo.dbId ?? photo.id"
                type="button"
                class="pick-photo__photo"
                :disabled="pickingId !== null"
                @click="pick(photo)"
              >
                <img :src="photo.url || photo.full" alt="" loading="lazy" decoding="async" />
                <span v-if="pickingId === (photo.dbId ?? photo.id)" class="pick-photo__picking">
                  <v-progress-circular indeterminate color="white" size="26" />
                </span>
              </button>
            </div>
          </template>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import { fetchPhotoFile, loadPhotosFromFolder } from '@/services/photosService'
import { getAllVoyagesFromDataVoyages } from '@/services/voyageService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiChevronLeft, mdiClose } from '@mdi/js'
import { onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

// `frame` (cadre photo de la bibliothèque) : la photo elle-même est rendue (`onPickPhoto`), pas un
// fichier à recadrer.
const props = defineProps<{
  kind: 'avatar' | 'cover' | 'frame'
  onPicked?: (file: File) => void
  onPickPhoto?: (photo: IPhoto) => void
}>()

const SUBTITLES = { avatar: 'Nouvelle photo de profil', cover: 'Nouvelle couverture du profil', frame: 'Photo du cadre' }

const { close } = useModalStore()
const toast = useToast()
const authStore = useAuthStore()
const { mobile } = useDisplay()

const isLoading = ref(true)
const albums = ref<IVoyage[]>([])
const album = ref<IVoyage | null>(null)
const photos = ref<IPhoto[]>([])
const pickingId = ref<number | null>(null)

onMounted(async () => {
  try {
    const list = await getAllVoyagesFromDataVoyages(authStore.currentUsername ?? undefined)
    albums.value = list.filter((v) => v.picture && v.picture !== 'Photo')
  } catch {
    toast.displayError({ message: 'Impossible de charger vos albums.' })
  } finally {
    isLoading.value = false
  }
})

// Photos de l'album (pas les vidéos).
const openAlbum = async (item: IVoyage) => {
  album.value = item
  isLoading.value = true
  try {
    photos.value = (await loadPhotosFromFolder(item.folder)).filter((p) => p.type !== 'video' && p.dbId)
  } catch {
    toast.displayError({ message: "Impossible de charger les photos de l'album." })
    photos.value = []
  } finally {
    isLoading.value = false
  }
}

const backToAlbums = () => {
  album.value = null
  photos.value = []
}

// Photo choisie : récupérée en entier, puis recadrage (cette fenêtre se ferme).
const pick = async (photo: IPhoto) => {
  if (!photo.dbId) return
  if (props.kind === 'frame') {
    close()
    props.onPickPhoto?.(photo)
    return
  }
  pickingId.value = photo.dbId ?? photo.id
  try {
    const file = await fetchPhotoFile(photo.dbId, photo.title)
    close()
    props.onPicked?.(file)
  } catch {
    toast.displayError({ message: 'Impossible de récupérer cette photo.' })
  } finally {
    pickingId.value = null
  }
}
</script>

<style scoped>
.pick-photo {
  display: flex;
  flex-direction: column;
  width: 640px;
  max-width: 100%;
  height: min(80vh, 680px);
}

.pick-photo__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 12px 10px 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.pick-photo__titles {
  flex: 1;
  min-width: 0;
}

.pick-photo__title {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.pick-photo__sub {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.pick-photo__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
}

.pick-photo__empty {
  margin: 40px 0;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.pick-photo__albums {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}

.pick-photo__album {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.pick-photo__album img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.pick-photo__album:hover img {
  filter: brightness(0.92);
}

.pick-photo__album-title {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.pick-photo__photos {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 4px;
}

.pick-photo__photo {
  position: relative;
  padding: 0;
  border: none;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  aspect-ratio: 1;
  cursor: pointer;
  overflow: hidden;
}

.pick-photo__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pick-photo__photo:hover img {
  filter: brightness(0.9);
}

.pick-photo__picking {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
}
</style>
