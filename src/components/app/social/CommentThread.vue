<template>
  <div class="d-flex flex-column">
    <BaseTypography
      :variant="ITypographyVariant.body1"
      :text="`Commentaires (${comments.length})`"
      class="font-weight-semiBold mb-2"
    />

    <div v-if="isLoading && comments.length === 0" class="d-flex justify-center py-4">
      <v-progress-circular indeterminate color="primary" size="24" />
    </div>

    <div v-else-if="comments.length === 0" class="py-2">
      <BaseTypography :variant="ITypographyVariant.body2" text="Aucun commentaire pour le moment." class="text-medium-emphasis" />
    </div>

    <div v-else class="d-flex flex-column ga-3 mb-3">
      <div v-for="comment in comments" :key="comment.id" class="d-flex align-start ga-2">
        <v-avatar size="28" color="primary" class="flex-shrink-0">
          <span class="text-caption font-weight-bold text-white">{{ initial(comment) }}</span>
        </v-avatar>
        <div class="flex-grow-1" style="min-width: 0">
          <div class="d-flex align-center ga-2 flex-wrap">
            <BaseTypography :variant="ITypographyVariant.body2" :text="comment.displayName || comment.username" class="font-weight-semiBold" />
            <BaseTypography :variant="ITypographyVariant.caption" :text="formatCommentDate(comment.createdAt)" class="text-medium-emphasis" />
          </div>
          <BaseTypography :variant="ITypographyVariant.body2" :text="comment.body" class="text-break" />
        </div>
        <v-icon
          v-if="canDelete(comment)"
          :icon="mdiClose"
          size="16"
          class="cursor-pointer flex-shrink-0 mt-1"
          @click="onDelete(comment)"
        />
      </div>
    </div>

    <div v-if="isAuthenticated" class="d-flex align-end ga-2">
      <BaseInputTextarea v-model="draft" placeholder="Écrire un commentaire..." class="flex-grow-1" />
      <v-btn
        :icon="mdiSend"
        variant="text"
        color="primary"
        aria-label="Envoyer le commentaire"
        :disabled="!draft.trim() || isSending"
        :loading="isSending"
        @click="onSubmit"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useComments } from '@/composables/social/useComments'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { Comment } from '@/services/commentsService'
import type { LikeTargetType } from '@/services/likesService'
import { useAuthStore } from '@/stores/authStore'
import { mdiClose, mdiSend } from '@mdi/js'
import { onMounted, ref, watch } from 'vue'

const props = defineProps<{
  targetType: LikeTargetType
  targetId: number
  isTargetOwner?: boolean
}>()

const authStore = useAuthStore()
const isAuthenticated = authStore.isAuthenticated

const { isLoading, list, create, remove } = useComments()
const comments = ref<Comment[]>([])
const draft = ref('')
const isSending = ref(false)

const initial = (comment: Comment) => (comment.displayName || comment.username || '?').charAt(0).toUpperCase()

const formatCommentDate = (isoDate: string) =>
  new Date(isoDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

const canDelete = (comment: Comment) =>
  authStore.isAdmin || props.isTargetOwner || comment.username === authStore.currentUsername

const load = async () => {
  comments.value = await list(props.targetType, props.targetId)
}

const onSubmit = async () => {
  const body = draft.value.trim()
  if (!body) return
  isSending.value = true
  const created = await create(props.targetType, props.targetId, body)
  if (created) {
    comments.value = [...comments.value, created]
    draft.value = ''
  }
  isSending.value = false
}

const onDelete = async (comment: Comment) => {
  const ok = await remove(comment.id)
  if (ok) {
    comments.value = comments.value.filter((c) => c.id !== comment.id)
  }
}

onMounted(load)
watch(() => [props.targetType, props.targetId], load)
</script>
