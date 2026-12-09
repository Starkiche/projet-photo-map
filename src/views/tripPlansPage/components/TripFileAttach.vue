<template>
  <span v-if="filesCount < MAX_FILES" class="trip-file-attach">
    <!-- Joindre : d'abord pour qui, puis le ou les fichiers. -->
    <v-menu location="bottom start">
      <template #activator="{ props: menuProps }">
        <!-- Icône seule (ligne d'actions d'une adresse) ou bouton avec libellé (billet). -->
        <button
          v-bind="menuProps"
          type="button"
          class="trip-file-attach__btn"
          :class="{ 'trip-file-attach__btn--icon': iconOnly }"
          :aria-label="buttonLabel"
          :title="`${buttonLabel} (PDF ou photo, 10 Mo max)`"
        >
          <v-progress-circular v-if="isUploading" indeterminate size="14" width="2" />
          <v-icon v-else :icon="mdiPaperclip" :size="iconOnly ? 17 : 15" />
          <template v-if="!iconOnly">{{ buttonLabel }}</template>
        </button>
      </template>
      <v-list density="compact">
        <v-list-subheader>Pour qui ?</v-list-subheader>
        <v-list-item v-for="person in participants" :key="person.id" :title="person.displayName" @click="pickFiles(person.id)" />
        <v-list-item title="Pour le groupe" @click="pickFiles(null)" />
      </v-list>
    </v-menu>
    <input aria-label="Joindre des fichiers" ref="fileInput" type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" class="d-none" @change="onFilesSelected" />
  </span>
</template>

<script setup lang="ts">
import useToast from '@/composables/utils/useToast'
import type { ITripFileOwner } from '@/services/tripPlansService'
import type { ITripParticipant } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { TRIP_FILES_KEY } from '@/views/tripPlansPage/tripPlaceDrag'
import { mdiPaperclip } from '@mdi/js'
import { computed, inject, ref } from 'vue'

const props = defineProps<{
  kind: ITripFileOwner
  ownerId: number
  filesCount: number
  participants: ITripParticipant[]
  iconOnly?: boolean
  label?: string
}>()

const buttonLabel = computed(() => props.label ?? 'Joindre un billet')

const MAX_FILE_MB = 10
const MAX_FILES = 10

const filesActions = inject(TRIP_FILES_KEY, null)
const toast = useToast()
const fileInput = ref<HTMLInputElement | null>(null)
const isUploading = ref(false)
// Voyageur choisi avant d'ouvrir le sélecteur de fichiers (null : pour le groupe).
let pendingParticipantId: number | null = null

const pickFiles = (participantId: number | null) => {
  pendingParticipantId = participantId
  fileInput.value?.click()
}

const onFilesSelected = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])].slice(0, MAX_FILES - props.filesCount)
  input.value = ''
  const tooBig = files.filter((file) => file.size > MAX_FILE_MB * 1024 * 1024)
  if (tooBig.length) toast.displayError({ message: `Fichier trop lourd (${MAX_FILE_MB} Mo maximum) : ${tooBig.map((file) => file.name).join(', ')}` })
  const toUpload = files.filter((file) => file.size <= MAX_FILE_MB * 1024 * 1024)
  if (!toUpload.length || !filesActions) return
  isUploading.value = true
  try {
    for (const file of toUpload) await filesActions.upload(props.kind, props.ownerId, file, pendingParticipantId ?? undefined)
  } finally {
    isUploading.value = false
  }
}
</script>

<style scoped>
.trip-file-attach {
  display: inline-flex;
}

.trip-file-attach__btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border: 1px dashed rgba(var(--v-border-color), 0.4);
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

/* Même gabarit que « note + » / « prix + » d'une adresse (TripPlaceRow.vue). */
.trip-file-attach__btn--icon {
  justify-content: center;
  width: 30px;
  height: 26px;
  padding: 0;
  border-radius: var(--pm-radius-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-file-attach__btn:hover {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primaryText));
}
</style>
