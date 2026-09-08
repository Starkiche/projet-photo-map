<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 460px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Participants" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>

        <div class="d-flex flex-column ga-2 mb-4">
          <div v-for="participant in participants" :key="participant.id">
            <div class="d-flex align-center ga-2">
              <v-avatar size="32" color="primary">
                <v-img v-if="participant.avatarUrl" :src="participant.avatarUrl" cover />
                <span v-else class="text-caption font-weight-bold text-white">{{ participant.displayName.charAt(0).toUpperCase() }}</span>
              </v-avatar>
              <div class="flex-grow-1">
                <BaseTypography :text="participant.displayName" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
                <BaseTypography :text="roleLabel(participant)" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
              </div>
              <v-btn
                v-if="!participant.hasAccount"
                :icon="mdiAccountArrowRight"
                size="x-small"
                variant="text"
                title="Associer un compte"
                @click="toggleLinking(participant.id)"
              />
              <v-btn v-if="participant.role !== 'owner'" :icon="mdiClose" size="x-small" variant="text" @click="onRemove(participant.id)" />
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
import { mdiAccountArrowRight, mdiClose } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{
  participants: ITripParticipant[]
  onAdd: (data: { displayName?: string; username?: string }) => Promise<boolean>
  onRemoveParticipant: (participantId: number) => Promise<boolean>
  onLink: (participantId: number, username: string) => Promise<boolean>
}>()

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
    .filter((f) => !props.participants.some((p) => p.username === f.username))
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
  if (p.role === 'owner') return 'Créateur du plan'
  if (p.hasAccount) return `Collaborateur (@${p.username})`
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
