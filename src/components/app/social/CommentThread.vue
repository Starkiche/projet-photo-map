<template>
  <!-- Masqué si le propriétaire de l'album a désactivé les commentaires (album et ses photos). -->
  <div v-if="!settings.commentsDisabled" class="d-flex flex-column">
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
        <v-avatar size="28" :color="comment.avatarUrl ? undefined : 'primary'" class="flex-shrink-0 cursor-pointer" @click="goToProfile(comment)">
          <v-img v-if="comment.avatarUrl" :src="comment.avatarUrl" cover />
          <span v-else class="pm-text-xs font-weight-bold text-white">{{ initial(comment) }}</span>
        </v-avatar>
        <div class="flex-grow-1" style="min-width: 0">
          <div class="d-flex align-center ga-2 flex-wrap">
            <BaseTypography
              :variant="ITypographyVariant.body2"
              :text="comment.displayName || comment.username"
              class="font-weight-semiBold cursor-pointer"
              @click="goToProfile(comment)"
            />
            <BaseTypography :variant="ITypographyVariant.caption" :text="formatCommentDate(comment.createdAt)" class="text-medium-emphasis" />
            <div v-if="editingId !== comment.id && (canEdit(comment) || canDelete(comment))" class="d-flex align-center ga-1 ml-n1">
              <v-icon
                v-if="canEdit(comment)"
                :icon="mdiPencilOutline"
                size="16"
                class="cursor-pointer"
                @click="startEdit(comment)"
              />
              <v-icon
                v-if="canDelete(comment)"
                :icon="mdiClose"
                size="16"
                class="cursor-pointer"
                @click="onDelete(comment)"
              />
            </div>
            <BaseTypography v-if="comment.editedAt" :variant="ITypographyVariant.caption" text="(modifié)" class="text-medium-emphasis" />
          </div>

          <template v-if="editingId === comment.id">
            <BaseInputTextarea v-model="editDraft" :max-length="500" :max-lines="6" class="mt-1" />
            <div class="d-flex ga-2 mt-1">
              <PmBtn size="sm" text="Enregistrer" :loading="isLoading" @click="onSaveEdit(comment)" />
              <PmBtn variant="outline" size="sm" text="Annuler" :disabled="isLoading" @click="cancelEdit" />
            </div>
          </template>
          <BaseTypography v-else :variant="ITypographyVariant.body2" :text="comment.body" class="text-break" />
        </div>
      </div>
    </div>

    <div v-if="isAuthenticated" class="d-flex align-end ga-2">
      <BaseInputTextarea
        v-model="draft"
        placeholder="Ajouter un commentaire..."
        persistent-placeholder
        :max-length="500"
        :max-lines="6"
        class="flex-grow-1 comment-input"
      />
      <PmIconBtn
        :icon="mdiSend"
        tone="primary"
        label="Envoyer le commentaire"
        :disabled="!draft.trim() || isSending"
        :loading="isSending"
        @click="onSubmit"
      />
    </div>
    <BaseTypography
      v-else
      :variant="ITypographyVariant.body2"
      text="Connectez-vous pour commenter."
      class="text-medium-emphasis font-italic"
    />
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useComments } from '@/composables/social/useComments'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { Comment } from '@/services/commentsService'
import type { LikeTargetType } from '@/services/likesService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiClose, mdiPencilOutline, mdiSend } from '@mdi/js'
import { useInteractionSettings } from '@/composables/social/useInteractionSettings'
import { computed, onMounted, ref, toRef, watch } from 'vue'

const props = defineProps<{
  targetType: LikeTargetType
  targetId: number
  isTargetOwner?: boolean
}>()

const emit = defineEmits<{ 'count-change': [count: number] }>()

const { settings } = useInteractionSettings(toRef(props, 'targetType'), toRef(props, 'targetId'))

const authStore = useAuthStore()
// Réactif : un visiteur peut se connecter sans quitter la page (album partagé, VisitorBanner.vue).
const isAuthenticated = computed(() => authStore.isAuthenticated)

const { isLoading, list, create, update, remove } = useComments()
const comments = ref<Comment[]>([])
const draft = ref('')
const isSending = ref(false)
const editingId = ref<number | null>(null)
const editDraft = ref('')

watch(comments, (c) => emit('count-change', c.length))

const initial = (comment: Comment) => (comment.displayName || comment.username || '?').charAt(0).toUpperCase()

const modalStore = useModalStore()

// Ferme la modale courante avant de naviguer (sans effet si ce fil de commentaires n'est pas dans
// une modale, ex: page de détail d'un album) — sinon, depuis le panneau photo (ModalOpenPhoto),
// la modale resterait ouverte par-dessus le profil qu'on vient d'atteindre.
const goToProfile = (comment: Comment) => {
  modalStore.close()
  router.push({ name: RouteName.USER_PROFILE, params: { username: comment.username } })
}

const formatCommentDate = (isoDate: string) =>
  new Date(isoDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

// Modifier son propre commentaire uniquement — la suppression, elle, peut être faite par le
// propriétaire de l'album sur les commentaires des autres, mais pas la modification (cf. backend).
const canEdit = (comment: Comment) => authStore.isAdmin || comment.username === authStore.currentUsername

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

const startEdit = (comment: Comment) => {
  editingId.value = comment.id
  editDraft.value = comment.body
}

const cancelEdit = () => {
  editingId.value = null
  editDraft.value = ''
}

const onSaveEdit = async (comment: Comment) => {
  const body = editDraft.value.trim()
  if (!body) return
  const ok = await update(comment.id, body)
  if (ok) {
    comment.body = body
    comment.editedAt = new Date().toISOString()
    cancelEdit()
  }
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

<style scoped>
.comment-input :deep(textarea::placeholder) {
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  opacity: 1;
}
</style>
