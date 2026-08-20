<template>
  <div v-if="!allComplete && !dismissed" class="d-flex justify-center my-6">
    <v-card class="pa-4" style="width: min(560px, 100%)">
      <div class="d-flex align-center justify-space-between mb-2">
        <BaseTypography text="Complétez votre profil" :variant="ITypographyVariant.h3" class="font-weight-semiBold" />
        <v-icon :icon="mdiClose" class="cursor-pointer" size="20" aria-label="Masquer" @click="dismiss" />
      </div>
      <BaseTypography
        :text="`${completedCount}/${items.length} étapes complétées`"
        :variant="ITypographyVariant.body2"
        class="text-medium-emphasis mb-2"
      />
      <v-progress-linear :model-value="(completedCount / items.length) * 100" color="primary" height="6" rounded class="mb-4" />

      <div class="d-flex flex-column ga-3">
        <div v-for="item in items" :key="item.key" class="d-flex align-center ga-2">
          <v-icon :icon="item.done ? mdiCheckCircle : mdiCircleOutline" :color="item.done ? 'success' : 'grey'" size="20" />
          <BaseTypography
            :text="item.label"
            :variant="ITypographyVariant.body2"
            :class="{ 'text-decoration-line-through text-medium-emphasis': item.done }"
            style="flex: 1"
          />
          <BaseBtnPrimary v-if="!item.done" text="Ajouter" size="small" variant="text" @click="item.action" />
        </div>
      </div>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { PublicProfile } from '@/services/usersService'
import { mdiCheckCircle, mdiCircleOutline, mdiClose } from '@mdi/js'
import { computed, ref } from 'vue'

const props = defineProps<{ profile: PublicProfile; username: string }>()

const emit = defineEmits<{ 'edit-profile': []; 'trigger-avatar': []; 'trigger-cover': []; 'add-album': [] }>()

const dismissalKey = `profile-completion-dismissed-${props.username}`
const dismissed = ref(localStorage.getItem(dismissalKey) === 'true')

const items = computed(() => [
  { key: 'pseudo', label: 'Ajoutez un pseudo', done: !!props.profile.displayName, action: () => emit('edit-profile') },
  { key: 'avatar', label: 'Ajoutez une photo de profil', done: !!props.profile.avatarUrl, action: () => emit('trigger-avatar') },
  { key: 'cover', label: 'Ajoutez une photo de couverture', done: !!props.profile.coverUrl, action: () => emit('trigger-cover') },
  { key: 'bio', label: 'Rédigez une bio', done: !!props.profile.bio, action: () => emit('edit-profile') },
  { key: 'interests', label: 'Choisissez vos centres d\'intérêt photo', done: props.profile.interests.length > 0, action: () => emit('edit-profile') },
  { key: 'album', label: 'Ajoutez un album', done: props.profile.voyageCount > 0, action: () => emit('add-album') }
])

const completedCount = computed(() => items.value.filter((i) => i.done).length)
const allComplete = computed(() => completedCount.value === items.value.length)

const dismiss = () => {
  dismissed.value = true
  localStorage.setItem(dismissalKey, 'true')
}
</script>
