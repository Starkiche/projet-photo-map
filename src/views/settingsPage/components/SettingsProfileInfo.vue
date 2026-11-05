<template>
  <!-- Paramètres › Modifier mon profil : nom affiché (avec aperçu), bio, centres d'intérêt photo.
       Barre d'enregistrement fixée en bas de l'écran, affichée seulement s'il y a des modifications
       (au-dessus de la barre de navigation sur mobile). Styles : settingsSections.scss. -->
  <section class="settings-section profile-settings">
    <header class="settings-section__header">
      <span class="settings-section__icon"><v-icon :icon="mdiPencilOutline" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Modifier mon profil</h2>
        <p class="settings-section__subtitle">Ce que les autres voient sur votre profil.</p>
      </div>
    </header>

    <div v-if="isFetching" class="d-flex justify-center py-6">
      <v-progress-circular indeterminate color="primary" size="28" />
    </div>

    <template v-else>
      <div class="settings-card-label">Votre profil</div>
      <div class="settings-card settings-card__body">
        <!-- Aperçu en direct : photo + nom tel qu'il apparaîtra. -->
        <div class="profile-preview">
          <v-avatar size="48" :color="avatarUrl ? undefined : 'primary'">
            <v-img v-if="avatarUrl" :src="avatarUrl" cover />
            <span v-else class="pm-text-xl font-weight-medium font-weight-bold text-white">{{ initial }}</span>
          </v-avatar>
          <div class="profile-preview__text">
            <div class="profile-preview__name">{{ displayName.trim() || authStore.currentUsername }}</div>
            <div class="profile-preview__username">@{{ authStore.currentUsername }}</div>
          </div>
        </div>
        <BaseInputTextFields v-model="displayName" label="Nom affiché" placeholder="ex: Martin" :disabled="isLoading" />
        <p class="settings-item__hint mt-1">Laissez vide pour afficher votre nom d'utilisateur.</p>
      </div>

      <div class="settings-card-label">Bio</div>
      <div class="settings-card settings-card__body">
        <BaseInputTextarea v-model="bio" label="Bio" placeholder="Parlez un peu de vous..." :disabled="isLoading" />
        <div class="profile-counter" :class="{ 'profile-counter--over': bio.length > MAX_BIO_LENGTH }">
          {{ bio.length }} / {{ MAX_BIO_LENGTH }}
        </div>
      </div>

      <div class="settings-card-label">Centres d'intérêt photo</div>
      <div class="settings-card settings-card__body">
        <p class="settings-item__hint mb-3">
          {{ selectedInterests.length ? `${selectedInterests.length} sélectionné${selectedInterests.length > 1 ? 's' : ''}` : 'Choisissez ce que vous aimez photographier.' }}
        </p>
        <div class="d-flex flex-wrap ga-2">
          <v-chip
            v-for="interest in sortedInterests"
            :key="interest.value"
            :prepend-icon="interest.icon"
            :variant="selectedInterests.includes(interest.value) ? 'flat' : 'outlined'"
            :color="selectedInterests.includes(interest.value) ? 'primary' : undefined"
            size="small"
            :disabled="isLoading"
            class="cursor-pointer"
            @click="toggleInterest(interest.value)"
          >
            {{ interest.label }}
          </v-chip>
        </div>
      </div>

      <Transition name="profile-savebar">
        <div v-if="isDirty" class="profile-savebar" role="region" aria-label="Modifications non enregistrées">
          <span class="profile-savebar__state">
            {{ bio.length > MAX_BIO_LENGTH ? 'Bio trop longue' : 'Modifications non enregistrées' }}
          </span>
          <BaseBtnPrimary text="Annuler" variant="text" :disabled="isLoading" @click="reset()" />
          <BaseBtnPrimary
            text="Enregistrer"
            :prepend-icon="mdiCheck"
            :loading="isLoading"
            :disabled="bio.length > MAX_BIO_LENGTH"
            @click="save()"
          />
        </div>
      </Transition>
    </template>
  </section>
</template>

<script setup lang="ts">
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { PHOTOGRAPHY_INTERESTS } from '@/constants/photographyInterests'
import { useUpdateProfile } from '@/composables/users/useUpdateProfile'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useToast from '@/composables/utils/useToast'
import { mdiCheck, mdiPencilOutline } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'

const MAX_BIO_LENGTH = 500

const authStore = useAuthStore()
const toast = useToast()
const { isLoading, updateProfile } = useUpdateProfile()

const isFetching = ref(true)
const displayName = ref('')
const bio = ref('')
const selectedInterests = ref<string[]>([])
const avatarUrl = ref<string | undefined>()
// Dernier état enregistré : sert à savoir s'il y a des modifications.
const saved = ref({ displayName: '', bio: '', interests: [] as string[] })

const sortedInterests = [...PHOTOGRAPHY_INTERESTS].sort((a, b) => a.label.localeCompare(b.label, 'fr'))
const initial = computed(() => (displayName.value.trim() || authStore.currentUsername || '?').charAt(0).toUpperCase())

const isDirty = computed(
  () =>
    displayName.value !== saved.value.displayName ||
    bio.value !== saved.value.bio ||
    [...selectedInterests.value].sort().join() !== [...saved.value.interests].sort().join()
)

const toggleInterest = (value: string) => {
  const index = selectedInterests.value.indexOf(value)
  if (index === -1) selectedInterests.value.push(value)
  else selectedInterests.value.splice(index, 1)
}

// Annuler : retour au dernier état enregistré.
const reset = () => {
  displayName.value = saved.value.displayName
  bio.value = saved.value.bio
  selectedInterests.value = [...saved.value.interests]
}

// Quitter la page (ou passer à une autre section des paramètres) avec des modifications non
// enregistrées : confirmation ; fermer / recharger l'onglet : alerte du navigateur.
const confirmLeave = () => !isDirty.value || window.confirm('Vos modifications ne sont pas enregistrées. Quitter quand même ?')
onBeforeRouteLeave(confirmLeave)
onBeforeRouteUpdate(confirmLeave)
const onBeforeUnload = (e: BeforeUnloadEvent) => {
  if (isDirty.value) e.preventDefault()
}
window.addEventListener('beforeunload', onBeforeUnload)
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

const save = async () => {
  const result = await updateProfile({
    displayName: displayName.value,
    bio: bio.value,
    interests: selectedInterests.value
  })
  if (result) {
    saved.value = { displayName: displayName.value, bio: bio.value, interests: [...selectedInterests.value] }
    toast.displaySuccess({ message: 'Profil mis à jour.', hideCloseButton: true })
  }
}

onMounted(async () => {
  if (!authStore.currentUsername) return
  const profile = await usersService.getByUsername(authStore.currentUsername)
  displayName.value = profile.displayName ?? ''
  bio.value = profile.bio ?? ''
  selectedInterests.value = [...profile.interests]
  avatarUrl.value = profile.avatarUrl
  saved.value = { displayName: displayName.value, bio: bio.value, interests: [...profile.interests] }
  isFetching.value = false
})
</script>

<style scoped>
/* Place pour la barre d'enregistrement sous le dernier bloc. */
.profile-settings {
  padding-bottom: 88px;
}

.profile-savebar {
  position: fixed;
  left: 50%;
  bottom: var(--fab-bottom, 24px);
  z-index: 1005;
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(560px, calc(100vw - 24px));
  padding: 10px 10px 10px 18px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-lg);
  transform: translateX(-50%);
}

.profile-savebar__state {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.profile-savebar-enter-active,
.profile-savebar-leave-active {
  transition:
    transform 0.25s ease,
    opacity 0.25s ease;
}

.profile-savebar-enter-from,
.profile-savebar-leave-to {
  opacity: 0;
  transform: translate(-50%, 24px);
}

.profile-preview {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.profile-preview__text {
  min-width: 0;
}

.profile-preview__name {
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.profile-preview__username {
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.profile-counter {
  margin-top: 4px;
  font-size: var(--pm-text-xs);
  text-align: right;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.profile-counter--over {
  font-weight: 700;
  color: rgb(var(--v-theme-error));
}
</style>
