<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="members-content">
        <div class="members-head">
          <div>
            <div class="members-title">Membres de l'album</div>
            <div class="members-subtitle">
              Chacun ajoute ses photos (stockées dans son propre espace) et écrit ses notes du jour.
            </div>
          </div>
          <button type="button" class="members-close" aria-label="Fermer" @click="close()">
            <v-icon :icon="mdiClose" size="20" />
          </button>
        </div>

        <div v-if="isLoading" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="28" />
        </div>

        <template v-else-if="data">
          <!-- Créateur : invitations -->
          <template v-if="isAlbumOwner">
            <div v-if="voyage.visibility === 'private'" class="members-warning">
              <v-icon :icon="mdiLockOutline" size="16" class="flex-shrink-0" />
              <span
                >Un album partagé ne peut pas être privé : passez-le en public ou abonnés (« Modifier les infos de
                l'album ») pour inviter des membres.</span
              >
            </div>
            <template v-else>
              <!-- Album pas encore partagé : ses photos restreintes s'ouvriront à tous ceux qui voient l'album -->
              <div v-if="!voyage.isShared && restrictedPhotoCount" class="members-warning">
                <v-icon :icon="mdiEyeOutline" size="16" class="flex-shrink-0" />
                <span>
                  {{ restrictedPhotoCount > 1 ? `${restrictedPhotoCount} photos sont` : 'Une photo est' }} en abonnés ou
                  privé{{ restrictedPhotoCount > 1 ? 'es' : 'e' }}. Dès qu'un membre aura accepté, toutes les photos de
                  l'album seront visibles par ceux qui voient l'album, et leur visibilité ne pourra plus être changée.
                </span>
              </div>
              <v-text-field
                v-model="search"
                :prepend-inner-icon="mdiAccountSearchOutline"
                :placeholder="isFull ? `${data.maxMembers} membres maximum atteint` : 'Rechercher parmi vos abonnés'"
                :disabled="isFull"
                variant="outlined"
                rounded="lg"
                density="compact"
                hide-details
                clearable
              />
              <p class="members-hint">Vous pouvez inviter uniquement vos abonnés.</p>
              <div v-if="results.length" class="members-results">
                <button
                  v-for="user in results"
                  :key="user.username"
                  type="button"
                  class="members-row members-row--button"
                  :disabled="busy === user.username"
                  @click="invite(user.username)"
                >
                  <UserAvatar :user="user" />
                  <span class="members-row__name"
                    >{{ user.displayName || user.username }}<small>@{{ user.username }}</small></span
                  >
                  <v-icon :icon="mdiAccountPlusOutline" size="20" color="primary" />
                </button>
              </div>
              <p v-else-if="followersLoaded && !invitableFollowers.length" class="members-hint">
                {{
                  followers.length
                    ? 'Tous vos abonnés sont déjà membres ou invités.'
                    : "Vous n'avez pas encore d'abonnés à inviter."
                }}
              </p>
            </template>
          </template>

          <div class="members-count">
            {{ data.members.filter((m) => m.status === 'accepted').length + 1 }} membre{{
              data.members.length ? 's' : ''
            }}
            · {{ data.members.length }} / {{ data.maxMembers }} invités
          </div>

          <div class="members-list">
            <div v-if="data.owner" class="members-row">
              <UserAvatar :user="data.owner" />
              <span class="members-row__name"
                >{{ data.owner.displayName || data.owner.username }}<small>@{{ data.owner.username }}</small></span
              >
              <span class="members-badge members-badge--owner">Créateur</span>
            </div>
            <div v-for="member in data.members" :key="member.username" class="members-row">
              <UserAvatar :user="member" />
              <span class="members-row__name"
                >{{ member.displayName || member.username }}<small>@{{ member.username }}</small></span
              >
              <span v-if="member.status === 'pending'" class="members-badge">Invitation envoyée</span>
              <button
                v-if="isAlbumOwner"
                type="button"
                class="members-remove"
                :aria-label="member.status === 'pending' ? 'Annuler l\'invitation' : 'Retirer du partage'"
                :title="member.status === 'pending' ? 'Annuler l\'invitation' : 'Retirer du partage'"
                :disabled="busy === member.username"
                @click="askRemove(member)"
              >
                <v-icon :icon="mdiClose" size="18" />
              </button>
            </div>
          </div>

          <!-- Confirmation : retirer un membre / quitter (ses photos sont supprimées). -->
          <div v-if="pendingRemoval" class="members-confirm">
            <span>
              {{
                pendingRemoval.self
                  ? "Quitter l'album ? Vos photos et vos notes de cet album seront supprimées."
                  : pendingRemoval.status === 'pending'
                    ? `Annuler l'invitation de ${pendingRemoval.name} ?`
                    : `Retirer ${pendingRemoval.name} ? Ses photos et ses notes de cet album seront supprimées.`
              }}
            </span>
            <div class="d-flex ga-2 justify-end">
              <BaseBtnPrimary text="Annuler" variant="text" size="small" @click="pendingRemoval = null" />
              <BaseBtnPrimary
                :text="pendingRemoval.self ? 'Quitter' : 'Confirmer'"
                color="error"
                size="small"
                :loading="!!busy"
                @click="confirmRemove()"
              />
            </div>
          </div>

          <BaseBtnPrimary
            v-if="data.myStatus === 'accepted' && !pendingRemoval"
            class="mt-4"
            text="Quitter l'album"
            variant="outlined"
            color="error"
            block
            :prepend-icon="mdiLogoutVariant"
            @click="askLeave()"
          />
        </template>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import {
  sharedAlbumErrorOf,
  sharedAlbumService,
  type AlbumMember,
  type AlbumMembers,
  type AlbumUser
} from '@/services/sharedAlbumService'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import {
  mdiAccountPlusOutline,
  mdiAccountSearchOutline,
  mdiClose,
  mdiEyeOutline,
  mdiLockOutline,
  mdiLogoutVariant
} from '@mdi/js'
import { computed, defineComponent, h, onMounted, ref } from 'vue'

// Membres d'un album partagé (bouton « Membres » de la page de l'album) : le créateur invite
// (10 membres max, album public ou abonnés), retire ; un membre peut quitter l'album. Retirer /
// quitter supprime les photos et notes du membre dans cet album (cf. backend).
const props = defineProps<{
  voyage: IVoyage
  // Photos de l'album en abonnés / privé (avertissement avant la première invitation)
  restrictedPhotoCount?: number
  // Liste des membres ou partage modifiés (la page relit l'album).
  onChanged?: () => void
  // Le membre a quitté l'album.
  onLeft?: () => void
}>()

const UserAvatar = defineComponent({
  props: { user: { type: Object as () => AlbumUser, required: true } },
  setup(p) {
    return () =>
      h('span', { class: 'members-avatar' }, [
        p.user.avatarUrl
          ? h('img', { src: p.user.avatarUrl, alt: '' })
          : h('span', (p.user.displayName || p.user.username).charAt(0).toUpperCase())
      ])
  }
})

const { close } = useModalStore()
const toast = useToast()
const authStore = useAuthStore()

const data = ref<AlbumMembers | null>(null)
const isLoading = ref(true)
const search = ref<string | null>('')
const busy = ref<string | null>(null)
const pendingRemoval = ref<{ username: string; name: string; status: AlbumMember['status']; self: boolean } | null>(
  null
)

const isAlbumOwner = computed(() => data.value?.myStatus === 'owner')
const isFull = computed(() => !!data.value && data.value.members.length >= data.value.maxMembers)

const load = async () => {
  try {
    data.value = await sharedAlbumService.members(props.voyage.id)
  } catch (err) {
    toast.displayError({ message: sharedAlbumErrorOf(err, 'Impossible de charger les membres.') })
  } finally {
    isLoading.value = false
  }
}
onMounted(async () => {
  await load()
  if (isAlbumOwner.value) await loadFollowers()
})

// Invitations : parmi les abonnés du créateur seulement (règle aussi imposée côté serveur), hors
// membres déjà là. Liste filtrée localement par la recherche (nom ou nom d'utilisateur).
const followers = ref<AlbumUser[]>([])
const followersLoaded = ref(false)
const loadFollowers = async () => {
  if (!authStore.currentUsername) return
  followers.value = await usersService.getFollowers(authStore.currentUsername).catch(() => [])
  followersLoaded.value = true
}
const invitableFollowers = computed(() => {
  const taken = new Set([data.value?.owner?.username, ...(data.value?.members.map((m) => m.username) ?? [])])
  return followers.value.filter((u) => !taken.has(u.username))
})
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
const results = computed(() => {
  const q = normalize(search.value?.trim() ?? '')
  const list = q
    ? invitableFollowers.value.filter((u) => normalize(`${u.displayName ?? ''} ${u.username}`).includes(q))
    : invitableFollowers.value
  return list.slice(0, 8)
})

const invite = async (username: string) => {
  busy.value = username
  try {
    await sharedAlbumService.invite(props.voyage.id, username)
    toast.displaySuccess({ message: 'Invitation envoyée.', hideCloseButton: true })
    search.value = ''
    await load()
    props.onChanged?.()
  } catch (err) {
    toast.displayError({ message: sharedAlbumErrorOf(err, "L'invitation a échoué.") })
  } finally {
    busy.value = null
  }
}

const askRemove = (member: AlbumMember) => {
  pendingRemoval.value = {
    username: member.username,
    name: member.displayName || member.username,
    status: member.status,
    self: false
  }
}

const askLeave = () => {
  const me = authStore.currentUsername
  if (me) pendingRemoval.value = { username: me, name: me, status: 'accepted', self: true }
}

const confirmRemove = async () => {
  const removal = pendingRemoval.value
  if (!removal) return
  busy.value = removal.username
  try {
    await sharedAlbumService.remove(props.voyage.id, removal.username)
    pendingRemoval.value = null
    if (removal.self) {
      toast.displaySuccess({ message: "Vous avez quitté l'album.", hideCloseButton: true })
      close()
      props.onLeft?.()
      return
    }
    await load()
    props.onChanged?.()
  } catch (err) {
    toast.displayError({ message: sharedAlbumErrorOf(err) })
  } finally {
    busy.value = null
  }
}
</script>

<style scoped>
.members-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px 22px 20px;
  width: 460px;
  max-width: 100%;
}

.members-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.members-title {
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.members-subtitle {
  margin-top: 2px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.members-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  cursor: pointer;
}

.members-warning,
.members-confirm {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 14px;
  border-radius: var(--pm-radius-md);
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.members-warning {
  flex-direction: row;
  align-items: flex-start;
  background: rgba(var(--v-theme-warning), var(--pm-alpha-12));
}

.members-confirm {
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
}

.members-hint {
  margin: -4px 0 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.members-results,
.members-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.members-results {
  padding: 4px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.members-count {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.members-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 6px 4px;
  border: none;
  border-radius: var(--pm-radius-md);
  background: none;
  color: inherit;
  text-align: left;
}

.members-row--button {
  cursor: pointer;
}

.members-row--button:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.members-row__name {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  font-weight: 700;
  font-size: var(--pm-text-md);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.members-row__name small {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

:deep(.members-avatar) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-weight: 700;
}

:deep(.members-avatar img) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.members-badge {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
}

.members-badge--owner {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.members-remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: rgb(var(--v-theme-error));
  cursor: pointer;
}

.members-remove:hover {
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
}
</style>
