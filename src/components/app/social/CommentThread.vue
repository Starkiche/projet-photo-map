<template>
  <!-- Fil de commentaires (photo, album) : chaque commentaire dans une bulle (nom, date relative, texte
       avec ses retours à la ligne et lignes vides), Modifier / Supprimer en petits liens dessous ;
       zone de saisie arrondie avec le bouton d'envoi dedans (Ctrl / ⌘ + Entrée pour envoyer, Entrée
       = nouvelle ligne). Masqué si le propriétaire a désactivé les commentaires (album et ses photos). -->
  <div v-if="!settings.commentsDisabled" class="comments">
    <div class="comments__head">
      <span class="comments__title">Commentaires</span>
      <span v-if="comments.length" class="comments__count">{{ comments.length }}</span>
    </div>

    <div v-if="isLoading && comments.length === 0" class="comments__loading">
      <v-progress-circular indeterminate color="primary" size="22" width="2" />
    </div>

    <p v-else-if="comments.length === 0" class="comments__empty">
      {{ isAuthenticated ? 'Aucun commentaire pour l’instant. Soyez le premier !' : 'Aucun commentaire pour l’instant.' }}
    </p>

    <ul v-else class="comments__list">
      <li v-for="comment in comments" :key="comment.id" class="comment">
        <button type="button" class="comment__avatar" :aria-label="`Profil de ${nameOf(comment)}`" @click="goToProfile(comment)">
          <v-avatar size="32" :color="comment.avatarUrl ? undefined : 'primary'">
            <v-img alt="" v-if="comment.avatarUrl" :src="comment.avatarUrl" cover />
            <span v-else class="comment__initial">{{ initial(comment) }}</span>
          </v-avatar>
        </button>
        <div class="comment__main">
          <div class="comment__bubble" :class="{ 'comment__bubble--editing': editingId === comment.id }">
            <div class="comment__meta">
              <button type="button" class="comment__name" @click="goToProfile(comment)">{{ nameOf(comment) }}</button>
              <time class="comment__date" :datetime="comment.createdAt" :title="fullDate(comment.createdAt)">
                {{ relativeDate(comment.createdAt) }}
              </time>
            </div>
            <textarea
              v-if="editingId === comment.id"
              ref="editInputRef"
              v-model="editDraft"
              class="comments__textarea comments__textarea--edit"
              :maxlength="MAX_LENGTH"
              rows="2"
              aria-label="Modifier le commentaire"
              @input="autoGrow"
              @keydown="onEditKeydown($event, comment)"
            />
            <p v-else class="comment__body">{{ comment.body }}</p>
          </div>
          <div class="comment__actions">
            <template v-if="editingId === comment.id">
              <button
                type="button"
                class="comment__action comment__action--primary"
                :disabled="isLoading || !editDraft.trim()"
                @click="onSaveEdit(comment)"
              >
                Enregistrer
              </button>
              <button type="button" class="comment__action" :disabled="isLoading" @click="cancelEdit">Annuler</button>
            </template>
            <template v-else>
              <span v-if="comment.editedAt" class="comment__edited">modifié</span>
              <button v-if="canEdit(comment)" type="button" class="comment__action" @click="startEdit(comment)">Modifier</button>
              <button
                v-if="canDelete(comment)"
                type="button"
                class="comment__action comment__action--danger"
                @click="onDelete(comment)"
              >
                Supprimer
              </button>
            </template>
          </div>
        </div>
      </li>
    </ul>

    <div v-if="isAuthenticated" class="comments__composer" :class="{ 'comments__composer--focus': composerFocused }">
      <textarea
        v-model="draft"
        class="comments__textarea"
        placeholder="Ajouter un commentaire…"
        :maxlength="MAX_LENGTH"
        rows="1"
        aria-label="Ajouter un commentaire"
        @input="autoGrow"
        @focus="composerFocused = true"
        @blur="composerFocused = false"
        @keydown="onComposerKeydown"
      />
      <PmIconBtn
        :icon="mdiSend"
        variant="solid"
        size="sm"
        label="Envoyer le commentaire"
        :disabled="!draft.trim() || isSending"
        :loading="isSending"
        class="comments__send"
        @click="onSubmit"
      />
    </div>
    <p v-if="isAuthenticated && draft.length > MAX_LENGTH - 50" class="comments__hint">{{ draft.length }} / {{ MAX_LENGTH }}</p>
    <p v-if="!isAuthenticated" class="comments__empty">Connectez-vous pour commenter.</p>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useComments } from '@/composables/social/useComments'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { Comment } from '@/services/commentsService'
import type { LikeTargetType } from '@/services/likesService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiSend } from '@mdi/js'
import { useInteractionSettings } from '@/composables/social/useInteractionSettings'
import { computed, nextTick, onMounted, ref, toRef, watch } from 'vue'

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

// Mêmes limites que le serveur (routes/comments.ts) : 500 caractères, 6 lignes.
const MAX_LENGTH = 500
const MAX_LINES = 6
const composerFocused = ref(false)
const editInputRef = ref<HTMLTextAreaElement[]>()

const nameOf = (comment: Comment) => comment.displayName || comment.username
const initial = (comment: Comment) => (nameOf(comment) || '?').charAt(0).toUpperCase()

// Champ qui grandit avec son contenu (jusqu'à ~6 lignes, puis il défile).
const autoGrow = (event: Event) => {
  const el = event.target as HTMLTextAreaElement
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}
const clampLines = (value: string) => value.split('\n').slice(0, MAX_LINES).join('\n')
watch(draft, (value) => {
  const next = clampLines(value)
  if (next !== value) draft.value = next
})
watch(editDraft, (value) => {
  const next = clampLines(value)
  if (next !== value) editDraft.value = next
})

// Ctrl / ⌘ + Entrée : envoyer ; Entrée seule : nouvelle ligne ; Échap (modification) : annuler.
const onComposerKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    onSubmit()
  }
}
const onEditKeydown = (event: KeyboardEvent, comment: Comment) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    onSaveEdit(comment)
  } else if (event.key === 'Escape') {
    event.stopPropagation()
    cancelEdit()
  }
}

// « à l'instant », « il y a 5 min », « il y a 3 h », « il y a 2 j », puis la date (« 12 mars »,
// avec l'année si ce n'est pas l'année en cours). Date complète au survol.
const relativeDate = (isoDate: string) => {
  const date = new Date(isoDate)
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000)
  if (minutes < 1) return 'à l’instant'
  if (minutes < 60) return `il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `il y a ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `il y a ${days} j`
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}
const fullDate = (isoDate: string) =>
  new Date(isoDate).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const modalStore = useModalStore()

// Ferme la modale courante avant de naviguer (sans effet si ce fil de commentaires n'est pas dans
// une modale, ex: page de détail d'un album) — sinon, depuis le panneau photo (ModalOpenPhoto),
// la modale resterait ouverte par-dessus le profil qu'on vient d'atteindre.
const goToProfile = (comment: Comment) => {
  modalStore.close()
  router.push({ name: RouteName.USER_PROFILE, params: { username: comment.username } })
}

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

const startEdit = async (comment: Comment) => {
  editingId.value = comment.id
  editDraft.value = comment.body
  await nextTick()
  const input = editInputRef.value?.[0]
  if (input) {
    input.style.height = `${input.scrollHeight}px`
    input.focus()
  }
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
.comments {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.comments__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.comments__title {
  font-size: var(--pm-text-md);
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
}

.comments__count {
  min-width: 22px;
  padding: 1px 7px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.comments__loading {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

.comments__empty,
.comments__hint {
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.comments__hint {
  margin-top: -6px;
  font-size: var(--pm-text-2xs);
  text-align: right;
}

.comments__list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.comment {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.comment__avatar {
  flex-shrink: 0;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  cursor: pointer;
}

.comment__initial {
  font-size: var(--pm-text-xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

.comment__main {
  flex: 1 1 auto;
  min-width: 0;
}

/* Bulle : fond gris léger, coin haut gauche resserré côté avatar. */
.comment__bubble {
  display: inline-block;
  max-width: 100%;
  padding: 8px 12px 9px;
  border-radius: var(--pm-radius-xs) var(--pm-radius-md) var(--pm-radius-md) var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.comment__bubble--editing {
  display: block;
}

.comment__meta {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px 8px;
  margin-bottom: 2px;
}

.comment__name {
  padding: 0;
  border: none;
  background: none;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
}

.comment__name:hover {
  text-decoration: underline;
}

.comment__date {
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Texte tel que saisi : retours à la ligne et lignes vides conservés. */
.comment__body {
  margin: 0;
  font-size: var(--pm-text-sm);
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: rgb(var(--v-theme-on-surface));
}

.comment__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 18px;
  margin-top: 3px;
  padding-left: 12px;
}

.comment__action {
  padding: 0;
  border: none;
  background: none;
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  cursor: pointer;
}

.comment__action:hover:not(:disabled) {
  color: rgb(var(--v-theme-on-surface));
  text-decoration: underline;
}

.comment__action:disabled {
  opacity: 0.5;
  cursor: default;
}

.comment__action--primary {
  color: rgb(var(--v-theme-primaryText));
}

.comment__action--danger:hover:not(:disabled) {
  color: rgb(var(--v-theme-error));
}

.comment__edited {
  font-size: var(--pm-text-2xs);
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Zone de saisie : champ arrondi, bouton d'envoi dedans en bas à droite. */
.comments__composer {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 6px 6px 6px 14px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.comments__composer--focus {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-ring-focus);
}

.comments__textarea {
  flex: 1 1 auto;
  min-width: 0;
  max-height: 140px;
  padding: 5px 0;
  border: none;
  outline: none;
  background: none;
  resize: none;
  font: inherit;
  font-size: var(--pm-text-sm);
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface));
}

.comments__textarea::placeholder {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.comments__textarea--edit {
  display: block;
  width: 100%;
  margin-top: 2px;
  padding: 6px 8px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  border-radius: var(--pm-radius-sm);
  background: rgb(var(--v-theme-surface));
}

.comments__textarea--edit:focus {
  border-color: rgb(var(--v-theme-primary));
}

.comments__send {
  flex-shrink: 0;
}
</style>
