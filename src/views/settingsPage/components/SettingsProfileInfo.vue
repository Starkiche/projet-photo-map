<template>
  <v-card class="pa-4" style="max-width: 480px">
    <BaseTypography text="Modifier mon profil" :variant="ITypographyVariant.h3" class="font-weight-semiBold mb-4" />

    <div v-if="isFetching" class="d-flex justify-center py-4">
      <v-progress-circular indeterminate color="primary" size="24" />
    </div>

    <div v-else class="d-flex flex-column ga-2">
      <BaseInputTextFields v-model="displayName" label="Nom affiché" placeholder="ex: Martin" :disabled="isLoading" />
      <BaseInputTextarea v-model="bio" label="Bio" placeholder="Parlez un peu de vous..." class="mt-2" :disabled="isLoading" />
      <BaseTypography
        :text="`${bio.length}/${MAX_BIO_LENGTH}`"
        :variant="ITypographyVariant.caption"
        class="text-medium-emphasis d-flex justify-end"
      />

      <BaseTypography text="Centres d'intérêt photo" :variant="ITypographyVariant.body2" class="font-weight-semiBold mt-2 mb-2" />
      <div class="d-flex flex-wrap ga-2">
        <v-chip
          v-for="interest in PHOTOGRAPHY_INTERESTS"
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

      <div class="d-flex justify-end mt-4">
        <BaseBtnPrimary text="Enregistrer" :loading="isLoading" :disabled="bio.length > MAX_BIO_LENGTH" @click="save()" />
      </div>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { PHOTOGRAPHY_INTERESTS } from '@/constants/photographyInterests'
import { useUpdateProfile } from '@/composables/users/useUpdateProfile'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useToast from '@/composables/utils/useToast'
import { onMounted, ref } from 'vue'

const MAX_BIO_LENGTH = 500

const authStore = useAuthStore()
const toast = useToast()
const { isLoading, updateProfile } = useUpdateProfile()

const isFetching = ref(true)
const displayName = ref('')
const bio = ref('')
const selectedInterests = ref<string[]>([])

const toggleInterest = (value: string) => {
  const index = selectedInterests.value.indexOf(value)
  if (index === -1) selectedInterests.value.push(value)
  else selectedInterests.value.splice(index, 1)
}

const save = async () => {
  const result = await updateProfile({
    displayName: displayName.value,
    bio: bio.value,
    interests: selectedInterests.value
  })
  if (result) {
    toast.displaySuccess({ message: 'Profil mis à jour.', hideCloseButton: true })
  }
}

onMounted(async () => {
  if (!authStore.currentUsername) return
  const profile = await usersService.getByUsername(authStore.currentUsername)
  displayName.value = profile.displayName ?? ''
  bio.value = profile.bio ?? ''
  selectedInterests.value = [...profile.interests]
  isFetching.value = false
})
</script>
