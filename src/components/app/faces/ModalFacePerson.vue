<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="face-person d-flex flex-column ga-3">
        <div class="d-flex align-center ga-3">
          <FaceAvatar :src="faces[0]?.thumb" :size="64" :dashed="isSuggestion" :unknown="!faces[0]?.personId" />
          <div class="flex-grow-1">
            <BaseTypography :text="title" :variant="ITypographyVariant.h3" class="font-weight-bold" />
            <p class="pm-text-sm text-medium-emphasis mt-1">Visible par toi seul.</p>
          </div>
          <PmIconBtn :icon="mdiClose" label="Fermer" variant="plain" :disabled="isSending" @click="close()" />
        </div>

        <!-- Proposition (« Guillaume ? ») : oui / non en un appui. -->
        <div v-if="isSuggestion && suggestedName" class="d-flex flex-wrap ga-2">
          <PmBtn
            :icon="mdiCheck"
            :text="`Oui, c'est ${suggestedName}`"
            :loading="isSending"
            @click="assign({ personId: faces[0]!.personId! })"
          />
          <PmBtn
            variant="outline"
            :icon="mdiClose"
            text="Non"
            :disabled="isSending"
            @click="run({ action: 'reject' })"
          />
        </div>

        <v-text-field
          v-model="query"
          :label="isSuggestion ? 'Ou quelqu’un d’autre' : 'Nom de la personne'"
          :prepend-inner-icon="mdiMagnify"
          variant="outlined"
          density="comfortable"
          hide-details
          autofocus
          :maxlength="60"
          :disabled="isSending"
          @keydown.enter.prevent="onEnter"
        />

        <div class="face-person__list">
          <button
            v-if="canCreate"
            type="button"
            class="face-person__row"
            :disabled="isSending"
            @click="assign({ name: trimmedQuery })"
          >
            <span class="face-person__plus"><v-icon :icon="mdiPlus" size="20" /></span>
            <span class="flex-grow-1 text-left">Ajouter « {{ trimmedQuery }} »</span>
          </button>
          <button
            v-for="person in matches"
            :key="person.id"
            type="button"
            class="face-person__row"
            :class="{ 'is-current': person.id === faces[0]?.personId && !isSuggestion }"
            :disabled="isSending"
            @click="assign({ personId: person.id })"
          >
            <FaceAvatar :src="person.thumb" :size="36" />
            <span class="flex-grow-1 text-left text-truncate">{{ person.name }}</span>
            <span class="pm-text-xs text-medium-emphasis">{{ photosLabel(person.photoCount) }}</span>
          </button>
          <p v-if="!matches.length && !canCreate" class="pm-text-sm text-medium-emphasis pa-2">
            Écris le prénom de la personne pour l’ajouter.
          </p>
        </div>

        <div class="d-flex flex-wrap justify-end ga-2">
          <PmBtn
            v-if="faces[0]?.personId && !isSuggestion"
            variant="text"
            :icon="mdiAccountRemoveOutline"
            text="Retirer le nom"
            :disabled="isSending"
            @click="run({ action: 'clear' })"
          />
          <PmBtn
            variant="text"
            :icon="mdiEyeOffOutline"
            :text="faces.length > 1 ? 'Ignorer ces visages' : 'Ignorer ce visage'"
            :disabled="isSending"
            @click="run({ action: 'ignore' })"
          />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import FaceAvatar from '@/components/app/faces/FaceAvatar.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { usePeopleList } from '@/composables/faces/usePeopleList'
import useToast from '@/composables/utils/useToast'
import type { IFace } from '@/interfaces/IFace'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { updateFaces, type IFaceUpdate } from '@/services/facesService'
import { useFaceScanStore } from '@/stores/faceScanStore'
import useModalStore from '@/stores/modalStore'
import { mdiAccountRemoveOutline, mdiCheck, mdiClose, mdiEyeOffOutline, mdiMagnify, mdiPlus } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

// Associer un ou plusieurs visages (même personne) à quelqu'un : une personne déjà enregistrée, ou
// une nouvelle (son nom). Ouvert depuis les visages sous une photo (PhotoFaces.vue) ou depuis la
// page « Personnes ». `onSaved` reçoit les visages mis à jour.
const props = defineProps<{
  faces: IFace[]
  onSaved?: (faces: IFace[]) => void
}>()

const { close } = useModalStore()
const toast = useToast()
const scanStore = useFaceScanStore()
const { people, load, reload } = usePeopleList()

const query = ref('')
const isSending = ref(false)

const isSuggestion = computed(() => props.faces.length === 1 && props.faces[0]?.status === 'suggested')
const suggestedName = computed(() => (isSuggestion.value ? props.faces[0]?.personName : null))
const title = computed(() => {
  const face = props.faces[0]
  if (props.faces.length > 1) return `Qui est-ce ? (${props.faces.length} visages)`
  if (face?.personName && !isSuggestion.value) return face.personName
  return 'Qui est-ce ?'
})

// Recherche sans tenir compte des majuscules ni des accents.
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const trimmedQuery = computed(() => query.value.trim().replace(/\s+/g, ' '))
const matches = computed(() => {
  const q = fold(trimmedQuery.value)
  const list = q ? people.value.filter((p) => fold(p.name).includes(q)) : people.value
  return list.slice(0, 30)
})
const canCreate = computed(
  () => !!trimmedQuery.value && !people.value.some((p) => fold(p.name) === fold(trimmedQuery.value))
)

const photosLabel = (n: number) => `${n.toLocaleString('fr-FR')} photo${n > 1 ? 's' : ''}`

const run = async (update: IFaceUpdate) => {
  if (isSending.value) return
  isSending.value = true
  try {
    const result = await updateFaces(
      props.faces.map((f) => f.id),
      update
    )
    if (update.action === 'assign' && result.recognized > 0) {
      toast.displaySuccess({
        message: `${result.recognized.toLocaleString('fr-FR')} autre${result.recognized > 1 ? 's' : ''} visage${result.recognized > 1 ? 's' : ''} reconnu${result.recognized > 1 ? 's' : ''} ou à confirmer.`,
        hideCloseButton: true
      })
    }
    void reload()
    void scanStore.refreshStatus()
    bus.emit(EventBusName.FACES_UPDATED, {
      photoIds: [...new Set(props.faces.map((f) => f.photoId))],
      faces: result.faces,
      recognized: result.recognized
    })
    close()
    props.onSaved?.(result.faces)
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible d’enregistrer, réessaie.' })
  } finally {
    isSending.value = false
  }
}

const assign = (target: { personId: number } | { name: string }) => run({ action: 'assign', ...target })

const onEnter = () => {
  const exact = people.value.find((p) => fold(p.name) === fold(trimmedQuery.value))
  if (exact) void assign({ personId: exact.id })
  else if (matches.value.length === 1 && trimmedQuery.value.length >= 2 && !canCreate.value)
    void assign({ personId: matches.value[0]!.id })
  else if (canCreate.value) void assign({ name: trimmedQuery.value })
}

onMounted(() => {
  void load()
})
</script>

<style scoped>
/* La fenêtre suit son contenu : largeur fixée pour que la liste et les boutons respirent. */
/* Même marges intérieures que les autres petites fenêtres (ModalPhotoDate.vue). */
.face-person {
  box-sizing: border-box;
  width: min(440px, calc(100vw - 48px));
  padding: 24px 24px 22px;
}

.face-person__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 300px;
  overflow-y: auto;
}

/* Ligne cliquable (personne) : rangée à sa mise en page, cf. règle des zones cliquables. */
.face-person__row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px;
  border: 0;
  border-radius: var(--pm-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: var(--pm-text-md);
  cursor: pointer;
}

.face-person__row:hover,
.face-person__row:focus-visible,
.face-person__row.is-current {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.face-person__plus {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}
</style>
