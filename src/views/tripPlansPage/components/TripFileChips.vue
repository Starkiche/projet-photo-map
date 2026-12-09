<template>
  <div class="trip-files">
    <!-- Fichiers joints (PDF ou photo) d'un billet, d'une adresse ou d'un hébergement : un par voyageur, ou pour le groupe ;
         ouverts dans un nouvel onglet. -->
    <span v-for="file in files" :key="file.id" class="trip-files__file">
      <button type="button" class="trip-files__chip" :title="`Ouvrir ${file.name}`" @click="openFile(file)">
        <v-progress-circular v-if="openingId === file.id" indeterminate size="14" width="2" />
        <v-icon v-else :icon="file.type === 'application/pdf' ? mdiFilePdfBox : mdiFileImageOutline" size="16" />
        <span v-if="ownerName(file)" class="trip-files__owner">{{ ownerName(file) }}</span>
        <span class="trip-files__name">{{ file.name }}</span>
      </button>
      <v-menu v-if="canEdit" location="bottom end">
        <template #activator="{ props: menuProps }">
          <button v-bind="menuProps" type="button" class="trip-files__icon" aria-label="Pour qui ?" title="Pour qui ?">
            <v-icon :icon="mdiAccountArrowRightOutline" size="16" />
          </button>
        </template>
        <v-list density="compact">
          <v-list-subheader>Pour qui ?</v-list-subheader>
          <v-list-item title="Pour le groupe" :active="!file.participantId" @click="filesActions?.assign(kind, ownerId, file.id, null)" />
          <v-list-item
            v-for="person in participants"
            :key="person.id"
            :title="person.displayName"
            :active="file.participantId === person.id"
            @click="filesActions?.assign(kind, ownerId, file.id, person.id)"
          />
        </v-list>
      </v-menu>
      <button v-if="canEdit" type="button" class="trip-files__icon" aria-label="Retirer le fichier" title="Retirer" @click="filesActions?.remove(kind, ownerId, file.id)">
        <v-icon :icon="mdiClose" size="16" />
      </button>
    </span>
    <slot />
  </div>
</template>

<script setup lang="ts">
import useToast from '@/composables/utils/useToast'
import { tripPlansService, type ITripFileOwner } from '@/services/tripPlansService'
import type { ITripParticipant, ITripTicketFile } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { TRIP_FILES_KEY, TRIP_PLAN_ID_KEY } from '@/views/tripPlansPage/tripPlaceDrag'
import { mdiAccountArrowRightOutline, mdiClose, mdiFileImageOutline, mdiFilePdfBox } from '@mdi/js'
import { inject, ref } from 'vue'

const props = defineProps<{
  kind: ITripFileOwner
  ownerId: number
  files: ITripTicketFile[]
  participants: ITripParticipant[]
  canEdit: boolean
}>()

const planId = inject(TRIP_PLAN_ID_KEY, 0)
const filesActions = inject(TRIP_FILES_KEY, null)
const toast = useToast()
const openingId = ref<number | null>(null)

const ownerName = (file: ITripTicketFile) => props.participants.find((p) => p.id === file.participantId)?.displayName

// Fichier privé : récupéré avec la session, puis ouvert. L'onglet est ouvert tout de suite (sinon
// bloqué comme fenêtre surgissante après l'attente).
const openFile = async (file: ITripTicketFile) => {
  const tab = window.open('', '_blank')
  openingId.value = file.id
  try {
    const blob = await tripPlansService.getFile(planId, props.kind, props.ownerId, file.id)
    const url = URL.createObjectURL(blob)
    if (tab) tab.location.href = url
    else window.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch {
    tab?.close()
    toast.displayError({ message: "Impossible d'ouvrir le fichier." })
  } finally {
    openingId.value = null
  }
}
</script>

<style scoped>
.trip-files {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  min-width: 0;
}

.trip-files__file {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.trip-files__chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  padding: 3px 10px;
  border: none;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

.trip-files__owner {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
}

.trip-files__name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.trip-files__icon {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  cursor: pointer;
}

.trip-files__icon:hover {
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}
</style>
