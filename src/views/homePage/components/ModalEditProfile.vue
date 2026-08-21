<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Modifier mon profil" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div class="pa-4" style="width: min(480px, 85vw); max-height: 70vh; overflow-y: auto">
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

        <v-divider class="my-4" />
        <div class="d-flex align-center justify-space-between">
          <div>
            <BaseTypography text="Compte privé" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
            <BaseTypography
              text="Les demandes de suivi devront être approuvées par vous avant que quelqu'un puisse vous suivre."
              :variant="ITypographyVariant.caption"
              class="font-italic text-medium-emphasis"
              style="font-size: 0.7rem"
            />
          </div>
          <v-switch v-model="isPrivate" color="primary" hide-details :disabled="isLoading" />
        </div>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" :loading="isLoading" @click="close()" />
      <BaseBtnPrimary class="ma-2" text="Enregistrer" :loading="isLoading" :disabled="bio.length > MAX_BIO_LENGTH" @click="save()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { PHOTOGRAPHY_INTERESTS } from '@/constants/photographyInterests'
import { useUpdateProfile } from '@/composables/users/useUpdateProfile'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { ref } from 'vue'

const MAX_BIO_LENGTH = 500

const props = defineProps<{
  displayName?: string
  bio?: string
  interests?: string[]
  isPrivate?: boolean
}>()

const emit = defineEmits<{
  (e: 'saved', result: { displayName?: string; bio?: string; interests?: string[]; isPrivate?: boolean }): void
}>()

const { close } = useModalStore()
const { isLoading, updateProfile } = useUpdateProfile()

const displayName = ref(props.displayName ?? '')
const bio = ref(props.bio ?? '')
const selectedInterests = ref<string[]>([...(props.interests ?? [])])
const isPrivate = ref(props.isPrivate ?? false)

const toggleInterest = (value: string) => {
  const index = selectedInterests.value.indexOf(value)
  if (index === -1) selectedInterests.value.push(value)
  else selectedInterests.value.splice(index, 1)
}

const save = async () => {
  const result = await updateProfile({
    displayName: displayName.value,
    bio: bio.value,
    interests: selectedInterests.value,
    isPrivate: isPrivate.value
  })
  if (result) {
    emit('saved', result)
    close()
  }
}
</script>
