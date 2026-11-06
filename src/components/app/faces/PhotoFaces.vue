<template>
  <!-- Visages d'une de ses photos, sous la photo (visualiseur) : rond découpé et nom, « Guillaume ? »
       avec oui / non, ou « Qui est-ce ? ». Un appui sur un visage : choisir ou ajouter la personne.
       Rien n'est affiché si la fonction est désactivée ou s'il n'y a aucun visage. -->
  <section v-if="isVisible" class="photo-faces" aria-label="Personnes sur la photo">
    <div class="d-flex align-center ga-2 mb-2 pm-text-sm font-weight-bold">
      <v-icon :icon="mdiAccountMultipleOutline" size="16" />
      Personnes
      <span class="font-weight-regular text-medium-emphasis">· visible par toi seul</span>
    </div>
    <div v-if="state === 'scanning' && !faces.length" class="d-flex align-center ga-2 pm-text-sm text-medium-emphasis">
      <v-progress-circular size="16" width="2" indeterminate />
      Recherche des visages…
    </div>
    <div v-else class="photo-faces__row">
      <div v-for="face in faces" :key="face.id" class="photo-faces__item">
        <button type="button" class="photo-faces__face" :aria-label="faceLabel(face)" @click="openPicker(face)">
          <FaceAvatar :src="face.thumb" :size="56" :dashed="face.status === 'suggested'" :unknown="!face.personId" />
        </button>
        <span class="photo-faces__name" :class="{ 'text-medium-emphasis': !face.personId }">{{ faceName(face) }}</span>
        <div v-if="face.status === 'suggested'" class="d-flex ga-1">
          <PmIconBtn
            :icon="mdiCheck"
            :label="`Oui, c'est ${face.personName}`"
            size="sm"
            variant="solid"
            :disabled="busyId === face.id"
            @click="quick(face, 'assign')"
          />
          <PmIconBtn
            :icon="mdiClose"
            :label="`Non, ce n'est pas ${face.personName}`"
            size="sm"
            variant="plain"
            :disabled="busyId === face.id"
            @click="quick(face, 'reject')"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import FaceAvatar from '@/components/app/faces/FaceAvatar.vue'
import ModalFacePerson from '@/components/app/faces/ModalFacePerson.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { usePeopleList } from '@/composables/faces/usePeopleList'
import useToast from '@/composables/utils/useToast'
import type { IFace } from '@/interfaces/IFace'
import type { IPhoto } from '@/interfaces/IPhoto'
import { getPhotoFaces, updateFaces } from '@/services/facesService'
import { useFaceScanStore } from '@/stores/faceScanStore'
import useModalStore from '@/stores/modalStore'
import { mdiAccountMultipleOutline, mdiCheck, mdiClose } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ photo?: IPhoto }>()

const scanStore = useFaceScanStore()
const modalStore = useModalStore()
const toast = useToast()
const { reload: reloadPeople } = usePeopleList()

const faces = ref<IFace[]>([])
const state = ref<'off' | 'loading' | 'scanning' | 'ready'>('loading')
const busyId = ref<number | null>(null)
let request = 0

const photoId = computed(() => (props.photo?.type === 'video' ? undefined : props.photo?.dbId))
const isVisible = computed(() => state.value !== 'off' && (faces.value.length > 0 || state.value === 'scanning'))

const faceName = (face: IFace) =>
  face.status === 'suggested' ? `${face.personName} ?` : (face.personName ?? 'Qui est-ce ?')
const faceLabel = (face: IFace) =>
  face.personName && face.status !== 'suggested' ? `${face.personName} : changer` : 'Identifier cette personne'

const load = async () => {
  const id = photoId.value
  const current = ++request
  if (!id) {
    state.value = 'off'
    faces.value = []
    return
  }
  if (!scanStore.status) await scanStore.refreshStatus()
  if (current !== request) return
  if (!scanStore.enabled) {
    state.value = 'off'
    faces.value = []
    return
  }
  try {
    const result = await getPhotoFaces(id)
    if (current !== request) return
    faces.value = result.faces
    if (!result.enabled) state.value = 'off'
    else if (result.scanned) state.value = 'ready'
    else {
      state.value = 'scanning'
      scanStore.scanPhotos([id])
    }
  } catch {
    if (current === request) state.value = 'off'
  }
}

const openPicker = (face: IFace) => {
  modalStore.open({ component: ModalFacePerson, componentProps: { faces: [face] } }, { stacked: true })
}

const quick = async (face: IFace, action: 'assign' | 'reject') => {
  busyId.value = face.id
  try {
    const result = await updateFaces([face.id], action === 'assign' ? { action, personId: face.personId! } : { action })
    if (action === 'assign' && result.recognized > 0) {
      toast.displaySuccess({
        message: `${result.recognized.toLocaleString('fr-FR')} autre${result.recognized > 1 ? 's' : ''} visage${result.recognized > 1 ? 's' : ''} de ${face.personName} reconnu${result.recognized > 1 ? 's' : ''} ou à confirmer.`,
        hideCloseButton: true
      })
    }
    void reloadPeople()
    void scanStore.refreshStatus()
    bus.emit(EventBusName.FACES_UPDATED, {
      photoIds: [face.photoId],
      faces: result.faces,
      recognized: result.recognized
    })
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible d’enregistrer, réessaie.' })
  } finally {
    busyId.value = null
  }
}

// Analyse terminée, visage identifié ici ou ailleurs (d'autres visages ont pu être reconnus) : relu.
const onFacesUpdated = (event: unknown) => {
  const { photoIds, recognized } = (event ?? {}) as { photoIds?: number[]; recognized?: number }
  if (!photoId.value) return
  if (!photoIds?.length || photoIds.includes(photoId.value) || (recognized ?? 0) > 0) void load()
}

watch(photoId, () => void load())
// Analyse arrêtée sans résultat pour cette photo (image illisible…) : on n'attend plus.
watch(
  () => scanStore.running,
  (running) => {
    if (!running && state.value === 'scanning')
      void load().then(() => {
        if (state.value === 'scanning') state.value = 'ready'
      })
  }
)

onMounted(() => {
  bus.on(EventBusName.FACES_UPDATED, onFacesUpdated)
  void load()
})
onBeforeUnmount(() => bus.off(EventBusName.FACES_UPDATED, onFacesUpdated))
</script>

<style scoped>
/* Rangée qui défile horizontalement (photo de groupe), sans barre visible. */
.photo-faces__row {
  display: flex;
  gap: 14px;
  overflow-x: auto;
  padding: 2px 2px 4px;
  scrollbar-width: none;
}

.photo-faces__row::-webkit-scrollbar {
  display: none;
}

.photo-faces__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 76px;
  flex-shrink: 0;
}

.photo-faces__face {
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  cursor: pointer;
}

.photo-faces__face:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.photo-faces__name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--pm-text-xs);
  font-weight: 600;
}
</style>
