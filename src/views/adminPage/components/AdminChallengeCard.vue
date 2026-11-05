<template>
  <!-- Admin : désactiver / réactiver le Défi d'un jour, avec le message affiché à tous à la place du
       défi (ex. photos inadaptées). Jour par défaut : aujourd'hui (heure de Paris). -->
  <v-card rounded="lg" flat border class="pa-6">
    <div class="d-flex flex-wrap align-center ga-4 mb-4">
      <v-text-field
        v-model="date"
        type="date"
        label="Jour du défi"
        density="compact"
        hide-details
        style="max-width: 220px"
      />
      <div v-if="status" class="pm-text-xs text-medium-emphasis">
        <template v-if="status.exists">
          {{ status.photosCount }} photo{{ status.photosCount > 1 ? 's' : '' }} tirée{{ status.photosCount > 1 ? 's' : '' }} ·
          {{ status.playersCount }} joueur{{ status.playersCount > 1 ? 's' : '' }}
        </template>
        <template v-else>Pas encore tiré (tirage à la première ouverture)</template>
      </div>
    </div>

    <!-- Texte qui se replie, interrupteur à taille fixe : sur mobile il était écrasé (à moitié visible). -->
    <div class="d-flex align-center justify-space-between ga-4">
      <div class="flex-grow-1" style="min-width: 0">
        <div class="pm-text-lg font-weight-semiBold">Désactiver le défi de ce jour</div>
        <div class="pm-text-xs text-medium-emphasis" style="max-width: 480px">
          Plus personne ne peut le jouer ; la page du défi affiche le message ci-dessous à tout le monde.
        </div>
      </div>
      <v-switch v-model="disabled" color="error" hide-details :disabled="isLoading" class="flex-grow-0 flex-shrink-0" />
    </div>

    <v-textarea
      v-model="message"
      label="Message affiché (facultatif)"
      placeholder="Ex. : Le défi du jour est en maintenance, revenez demain !"
      rows="2"
      auto-grow
      counter="300"
      maxlength="300"
      class="mt-4"
      :disabled="!disabled || isLoading"
    />

    <div class="d-flex justify-end">
      <PmBtn text="Enregistrer" :loading="isSaving" :disabled="isLoading" @click="save()" />
    </div>
  </v-card>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { challengeTodayParis } from '@/composables/challenge/useChallengeNewBadge'
import useToast from '@/composables/utils/useToast'
import { challengeErrorOf, challengeService, type ChallengeAdminStatus } from '@/services/challengeService'
import { onMounted, ref, watch } from 'vue'

const toast = useToast()

const date = ref(challengeTodayParis())
const status = ref<ChallengeAdminStatus | null>(null)
const disabled = ref(false)
const message = ref('')
const isLoading = ref(false)
const isSaving = ref(false)

const load = async () => {
  if (!date.value) return
  isLoading.value = true
  try {
    status.value = await challengeService.adminGet(date.value)
    disabled.value = status.value.disabled
    message.value = status.value.message
  } catch (err) {
    toast.displayError({ message: challengeErrorOf(err).message })
  } finally {
    isLoading.value = false
  }
}

const save = async () => {
  isSaving.value = true
  try {
    await challengeService.adminUpdate(date.value, disabled.value, disabled.value ? message.value : '')
    toast.displaySuccess({
      message: disabled.value ? 'Défi désactivé pour ce jour.' : 'Défi actif pour ce jour.',
      hideCloseButton: true
    })
    await load()
  } catch (err) {
    toast.displayError({ message: challengeErrorOf(err).message })
  } finally {
    isSaving.value = false
  }
}

watch(date, load)
onMounted(load)
</script>
