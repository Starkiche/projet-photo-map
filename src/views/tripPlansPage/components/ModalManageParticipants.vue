<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 460px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Participants" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>

        <div class="d-flex flex-column ga-2 mb-4">
          <div v-for="participant in list" :key="participant.id">
            <div class="d-flex align-center ga-2">
              <v-avatar size="32" color="primary">
                <v-img v-if="participant.avatarUrl" :src="participant.avatarUrl" cover />
                <span v-else class="text-caption font-weight-bold text-white">{{ participant.displayName.charAt(0).toUpperCase() }}</span>
              </v-avatar>
              <!-- Sans compte : nom modifiable (crayon). -->
              <div v-if="renamingId === participant.id" class="flex-grow-1 d-flex align-center ga-2">
                <BaseInputTextFields v-model="renameValue" density="compact" hide-details autofocus maxlength="50" @keydown.enter="onRename(participant.id)" @keydown.esc="renamingId = null" />
                <v-btn :icon="mdiCheck" size="x-small" variant="tonal" color="primary" aria-label="Valider le nom" :loading="isRenaming" @click="onRename(participant.id)" />
                <v-btn :icon="mdiClose" size="x-small" variant="text" aria-label="Annuler" @click="renamingId = null" />
              </div>
              <div v-else class="flex-grow-1">
                <BaseTypography :text="participant.displayName" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
                <BaseTypography :text="roleLabel(participant)" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
              </div>
              <v-btn
                v-if="canManage && !participant.hasAccount && renamingId !== participant.id"
                :icon="mdiPencilOutline"
                size="x-small"
                variant="text"
                title="Modifier le nom"
                aria-label="Modifier le nom"
                @click="startRename(participant)"
              />
              <v-btn
                v-if="canManage && !participant.hasAccount"
                :icon="mdiAccountArrowRight"
                size="x-small"
                variant="text"
                title="Associer un compte"
                @click="toggleLinking(participant.id)"
              />
              <v-btn v-if="canManage && participant.role !== 'owner'" :icon="mdiClose" size="x-small" variant="text" @click="onRemove(participant.id)" />
            </div>
            <!-- "Participant sans compte" auquel on peut associer un compte a posteriori, s'il s'en
                 est finalement créé un entre-temps (demande explicite). Même liste de followers
                 filtrée que l'invitation ci-dessous. -->
            <div v-if="linkingParticipantId === participant.id" class="d-flex ga-2 mt-2 ml-10">
              <v-autocomplete
                v-model="linkUsername"
                :items="followerOptions"
                item-title="label"
                item-value="username"
                placeholder="Choisir parmi mes abonnés"
                density="compact"
                hide-details
                clearable
              />
              <BaseBtnPrimary text="Associer" size="small" :loading="isAdding" @click="onLinkAccount(participant.id)" />
            </div>
          </div>
        </div>

        <!-- Pas créateur : quitter le voyage (désinscrit partout, billets joints supprimés). -->
        <div v-if="!canManage" class="leave-trip">
          <template v-if="!confirmingLeave">
            <BaseBtnPrimary text="Quitter le voyage" variant="outlined" color="error" size="small" :prepend-icon="mdiExitRun" @click="confirmingLeave = true" />
          </template>
          <template v-else>
            <BaseTypography
              text="Tu seras retiré du voyage, des adresses et billets où tu es inscrit, et tes billets joints seront supprimés."
              :variant="ITypographyVariant.caption"
              class="text-medium-emphasis mb-2"
            />
            <div class="d-flex ga-2">
              <BaseBtnPrimary text="Annuler" variant="text" size="small" :disabled="isLeaving" @click="confirmingLeave = false" />
              <BaseBtnPrimary text="Quitter" color="error" size="small" :loading="isLeaving" @click="onLeaveTrip" />
            </div>
          </template>
        </div>

        <template v-if="canManage">
        <v-divider class="mb-4" />

        <BaseTypography text="Inviter un utilisateur (collaborateur)" :variant="ITypographyVariant.body2" class="font-weight-semiBold mb-1" />
        <BaseTypography
          text="Seuls les utilisateurs qui vous suivent apparaissent ici."
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis mb-2"
        />
        <div class="d-flex ga-2 mb-4">
          <v-autocomplete
            v-model="inviteUsername"
            :items="followerOptions"
            item-title="label"
            item-value="username"
            placeholder="Nom d'utilisateur"
            density="compact"
            hide-details
            clearable
          />
          <BaseBtnPrimary text="Inviter" size="small" :loading="isAdding" @click="onAddByUsername" />
        </div>

        <BaseTypography
          text="Ou ajouter un participant sans compte (juste pour le budget, il n'aura pas accès au plan)"
          :variant="ITypographyVariant.body2"
          class="font-weight-semiBold mb-2"
        />
        <div class="d-flex ga-2">
          <BaseInputTextFields v-model="displayName" placeholder="Prénom" persistent-placeholder density="compact" hide-details />
          <BaseBtnPrimary text="Ajouter" size="small" :loading="isAdding" @click="onAddByName" />
        </div>
        </template>

        <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" class="text-red mt-2" />
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import type { ITripParticipant } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiAccountArrowRight, mdiCheck, mdiClose, mdiExitRun, mdiPencilOutline } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{
  participants: ITripParticipant[]
  onAdd: (data: { displayName?: string; username?: string }) => Promise<boolean>
  onRemoveParticipant: (participantId: number) => Promise<boolean>
  onLink: (participantId: number, username: string) => Promise<boolean>
  onRename?: (participantId: number, displayName: string) => Promise<boolean>
  liveParticipants?: () => ITripParticipant[]
  // Créateur (par défaut) : ajoute, renomme, retire. Sinon : liste en lecture et « Quitter ».
  canManage?: boolean
  meParticipantId?: number
  onLeave?: () => Promise<boolean>
}>()

const canManage = computed(() => props.canManage !== false)
const confirmingLeave = ref(false)
const isLeaving = ref(false)
const onLeaveTrip = async () => {
  if (!props.onLeave) return
  isLeaving.value = true
  const ok = await props.onLeave()
  isLeaving.value = false
  if (ok) close()
}

const list = computed(() => props.liveParticipants?.() ?? props.participants)

// Renommer un participant sans compte.
const renamingId = ref<number | null>(null)
const renameValue = ref('')
const isRenaming = ref(false)
const startRename = (participant: ITripParticipant) => {
  renamingId.value = participant.id
  renameValue.value = participant.displayName
}
const onRename = async (participantId: number) => {
  const name = renameValue.value.trim()
  if (!name || !props.onRename) return
  isRenaming.value = true
  const ok = await props.onRename(participantId, name)
  isRenaming.value = false
  if (ok) renamingId.value = null
}

const { close } = useModalStore()
const authStore = useAuthStore()

const inviteUsername = ref<string | null>(null)
const linkUsername = ref<string | null>(null)
const linkingParticipantId = ref<number | null>(null)
const displayName = ref('')
const isAdding = ref(false)
const error = ref('')

// Mes abonnés ("les gens qui sont abonnés à nous") — l'autocomplete filtre déjà nativement sur
// `item-title` au fur et à mesure de la saisie, pas besoin de filtrage manuel. Exclut ceux déjà
// participants du plan.
const followers = ref<{ username: string; displayName?: string }[]>([])
const followerOptions = computed(() =>
  followers.value
    .filter((f) => !list.value.some((p) => p.username === f.username))
    .map((f) => ({ username: f.username, label: f.displayName ? `${f.displayName} (@${f.username})` : f.username }))
)

onMounted(async () => {
  if (!authStore.currentUsername) return
  try {
    followers.value = await usersService.getFollowers(authStore.currentUsername)
  } catch {
    followers.value = []
  }
})

const roleLabel = (p: ITripParticipant) => {
  const me = p.id === props.meParticipantId ? ' · moi' : ''
  if (p.role === 'owner') return `Créateur du plan${me}`
  if (p.invitePending) return `Invitation en attente (@${p.username})${me}`
  if (p.hasAccount) return `Collaborateur (@${p.username})${me}`
  return 'Participant (pas de compte)'
}

const toggleLinking = (participantId: number) => {
  linkingParticipantId.value = linkingParticipantId.value === participantId ? null : participantId
  linkUsername.value = null
}

const onAddByUsername = async () => {
  if (!inviteUsername.value) return
  isAdding.value = true
  error.value = ''
  const ok = await props.onAdd({ username: inviteUsername.value })
  isAdding.value = false
  if (ok) inviteUsername.value = null
  else error.value = 'Utilisateur introuvable ou déjà participant'
}

const onAddByName = async () => {
  if (!displayName.value.trim()) return
  isAdding.value = true
  error.value = ''
  const ok = await props.onAdd({ displayName: displayName.value.trim() })
  isAdding.value = false
  if (ok) displayName.value = ''
}

const onLinkAccount = async (participantId: number) => {
  if (!linkUsername.value) return
  isAdding.value = true
  error.value = ''
  const ok = await props.onLink(participantId, linkUsername.value)
  isAdding.value = false
  if (ok) {
    linkingParticipantId.value = null
    linkUsername.value = null
  } else {
    error.value = 'Impossible d\'associer ce compte'
  }
}

const onRemove = async (participantId: number) => {
  await props.onRemoveParticipant(participantId)
}
</script>
