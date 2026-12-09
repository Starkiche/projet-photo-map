<template>
  <!-- Barre de commande unique du détail d'un album (remplace la carte like / commentaires, la
       carte des onglets et la barre d'actions verticale de droite sur PC, et le bouton réglages
       flottant sur mobile).
       PC : onglets Photos / Notes · like, commentaires · Partager, action principale, menu ⋯ —
       collée en haut au défilement. Mobile : like, commentaires · icônes Partager, action
       principale, ⋯ (panneau du bas) ; les onglets restent dans le sélecteur du bas de l'écran. -->
  <!-- Mobile : like et commentaires dans une rangée à part (qui défile avec la page) ; la barre
       collée en haut ne porte que les actions. -->
  <div v-if="mobile && showInteractions" class="album-command__social album-command__social--mobile">
    <LikeButton target-type="voyage" :target-id="voyageId" />
    <PmBtn
      v-if="commentsEnabled"
      variant="text"
      size="sm"
      :icon="mdiCommentOutline"
      :text="String(commentsCount)"
      :aria-label="`Commentaires (${commentsCount})`"
      @click="emit('comments')"
    />
  </div>

  <div v-if="hasContent" class="album-command" :class="{ 'album-command--mobile': mobile }">
    <div v-if="showTabs && !mobile" class="album-command__tabs" role="tablist" aria-label="Contenu de l'album">
      <button
        v-for="item in TABS"
        :key="item.value"
        type="button"
        role="tab"
        class="album-command__tab"
        :class="{ 'album-command__tab--active': tab === item.value }"
        :aria-selected="tab === item.value"
        @click="emit('update:tab', item.value)"
      >
        <v-icon :icon="item.icon" size="18" />
        {{ item.label }}
        <span v-if="item.value === 'photos'" class="album-command__tab-count">{{ photoCount }}</span>
      </button>
    </div>

    <div v-if="showInteractions && !mobile" class="album-command__social">
      <LikeButton target-type="voyage" :target-id="voyageId" />
      <PmBtn
        v-if="commentsEnabled"
        variant="text"
        size="sm"
        :icon="mdiCommentOutline"
        :text="String(commentsCount)"
        :aria-label="`Commentaires (${commentsCount})`"
        @click="emit('comments')"
      />
    </div>

    <span v-if="!mobile" class="flex-grow-1" />

    <div class="album-command__actions">
      <PmIconBtn v-if="primaryAction && mobile" :icon="primaryAction.icon" :label="primaryAction.label" variant="solid" @click="primaryAction.onClick()" />
      <PmBtn v-else-if="primaryAction" size="sm" :text="primaryAction.label" :icon="primaryAction.icon" @click="primaryAction.onClick()" />
      <PmIconBtn v-if="canShare" :icon="mdiShareVariantOutline" label="Partager" @click="emit('share')" />
      <PmIconBtn
        v-for="action in quickActions"
        :key="action.key"
        :icon="action.icon"
        :label="action.label"
        :disabled="action.disabled"
        @click="action.onClick()"
      />
      <PmIconBtn v-if="mobile && desktopGroups.length" :icon="mdiSort" label="Trier les photos" @click="sheetOpen = true" />
      <template v-else>
        <v-menu v-if="desktopGroups.length" location="bottom end" :offset="6">
          <template #activator="{ props: menuProps }">
            <PmIconBtn v-bind="menuProps" :icon="mdiSort" label="Trier les photos" />
          </template>
          <v-list density="compact" class="album-command__menu" nav>
            <template v-for="(group, groupIndex) in desktopGroups" :key="group.key">
              <v-divider v-if="groupIndex > 0" class="my-1" />
              <v-list-subheader v-if="group.title">{{ group.title }}</v-list-subheader>
              <p v-if="group.hint" class="album-command__hint">{{ group.hint }}</p>
              <v-list-item
                v-for="action in group.actions"
                :key="action.key"
                :title="action.label"
                :prepend-icon="action.icon"
                :active="action.active"
                :disabled="action.disabled"
                :class="{ 'album-command__item--danger': action.danger }"
                @click="action.onClick()"
              >
                <template v-if="action.active" #append>
                  <v-icon :icon="mdiCheck" size="18" color="primaryText" />
                </template>
              </v-list-item>
            </template>
          </v-list>
        </v-menu>
      </template>
      <PmIconBtn
        v-for="action in dangerActions"
        :key="action.key"
        :icon="action.icon"
        :label="action.label"
        tone="danger"
        :disabled="action.disabled"
        @click="action.onClick()"
      />
    </div>
  </div>

  <!-- Mobile : toutes les actions dans un panneau du bas, groupées, libellés complets. -->
  <v-bottom-sheet v-if="mobile" v-model="sheetOpen" max-width="560">
    <v-card class="album-sheet">
      <div class="album-sheet__handle" />
      <div class="album-sheet__title">{{ sheetTitle }}</div>
      <div class="album-sheet__body">
        <section v-for="group in desktopGroups" :key="group.key" class="album-sheet__group">
          <div v-if="group.title" class="album-sheet__group-title">{{ group.title }}</div>
          <p v-if="group.hint" class="album-sheet__hint">{{ group.hint }}</p>
          <button
            v-for="action in group.actions"
            :key="action.key"
            type="button"
            class="album-sheet__item"
            :class="{ 'album-sheet__item--danger': action.danger, 'album-sheet__item--active': action.active }"
            :disabled="action.disabled"
            @click="runFromSheet(action)"
          >
            <v-icon :icon="action.icon" size="20" />
            <span class="flex-grow-1">{{ action.label }}</span>
            <v-icon v-if="action.active" :icon="mdiCheck" size="18" />
          </button>
        </section>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import type { IArcAction } from '@/components/app/ArcActionMenu.vue'
import { useBackToClose } from '@/composables/utils/modalHistory'
import {
  mdiCheck,
  mdiCommentOutline,
  mdiSort,
  mdiImageMultipleOutline,
  mdiNoteTextOutline,
  mdiShareVariantOutline
} from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'

export interface IAlbumMenuAction extends IArcAction {
  // Choix en cours (tri des photos) : coché dans le menu.
  active?: boolean
}

export interface IAlbumMenuGroup {
  key: string
  title?: string
  hint?: string
  actions: IAlbumMenuAction[]
}

type AlbumTab = 'photos' | 'notes'

const props = defineProps<{
  voyageId: number
  tab: AlbumTab
  showTabs: boolean
  photoCount: number
  // Like / commentaires : connecté, et au moins l'un des deux non désactivé par le propriétaire.
  showInteractions: boolean
  commentsEnabled: boolean
  commentsCount: number
  canShare: boolean
  // Action mise en avant (ajouter des photos) ; tout le reste passe par le menu ⋯.
  primaryAction?: IAlbumMenuAction | null
  menuGroups: IAlbumMenuGroup[]
  sheetTitle?: string
}>()

const emit = defineEmits<{
  'update:tab': [tab: AlbumTab]
  comments: []
  share: []
}>()

const TABS: { value: AlbumTab; label: string; icon: string }[] = [
  { value: 'photos', label: 'Photos', icon: mdiImageMultipleOutline },
  { value: 'notes', label: 'Notes', icon: mdiNoteTextOutline }
]

const { mobile } = useDisplay()

const visibleGroups = computed(() => props.menuGroups.filter((group) => group.actions.length))
// PC : ces actions sortent du menu ⋯ et deviennent des boutons icône de la barre (même ordre).
// Ordre de la barre : Ajouter, Partager, Membres, Modifier, Notes, Dupliquer, Télécharger, Trier
// (menu : uniquement le tri), puis les suppressions à l'extrémité (en rouge).
// Notes et Dupliquer : boutons de la barre sur PC seulement (restent dans le panneau du bas sur mobile).
const quickActionKeys = computed(() =>
  mobile.value ? ['members', 'edit', 'zip'] : ['members', 'edit', 'notes', 'duplicate', 'zip']
)
const DANGER_ACTION_KEYS = ['delete-notes', 'delete']
const actionsByKeys = (keys: string[]) =>
  keys.flatMap((key) => visibleGroups.value.flatMap((group) => group.actions.filter((action) => action.key === key)))
const quickActions = computed(() => actionsByKeys(quickActionKeys.value))
const dangerActions = computed(() => actionsByKeys(DANGER_ACTION_KEYS))
const desktopGroups = computed(() =>
  visibleGroups.value
    .map((group) => ({ ...group, actions: group.actions.filter((a) => ![...quickActionKeys.value, ...DANGER_ACTION_KEYS].includes(a.key)) }))
    .filter((group) => group.actions.length)
)
// Like / commentaires : dans la barre sur PC seulement (rangée à part sur mobile).
const hasContent = computed(
  () =>
    (props.showTabs && !mobile.value) ||
    (props.showInteractions && !mobile.value) ||
    props.canShare ||
    !!props.primaryAction ||
    visibleGroups.value.length > 0
)

const sheetOpen = ref(false)
useBackToClose(() => sheetOpen.value, () => (sheetOpen.value = false))

const runFromSheet = (action: IAlbumMenuAction) => {
  sheetOpen.value = false
  action.onClick()
}
</script>

<style scoped>
/* PC : bande unique, collée en haut au défilement (fond légèrement translucide et flouté pour que
   les photos qui passent dessous restent devinées). */
.album-command {
  position: sticky;
  top: 12px;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 20px;
  padding: 6px 8px;
  border: 1px solid rgba(var(--v-border-color), var(--pm-alpha-12));
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: var(--pm-shadow-sm);
}

/* Sélecteur segmenté Photos / Notes. */
.album-command__tabs {
  display: flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.album-command__tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 14px;
  border: none;
  border-radius: var(--pm-radius-sm);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.album-command__tab:hover {
  color: rgb(var(--v-theme-on-surface));
}

.album-command__tab--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primaryText));
  box-shadow: var(--pm-shadow-sm);
}

.album-command__tab-count {
  padding: 1px 7px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
}

.album-command__tab--active .album-command__tab-count {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.album-command__social {
  display: flex;
  align-items: center;
  gap: 4px;
}

.album-command__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.album-command__menu {
  min-width: 270px;
}

.album-command__hint {
  max-width: 260px;
  margin: -4px 16px 6px;
  font-size: var(--pm-text-2xs);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.album-command__item--danger {
  color: rgb(var(--v-theme-error));
}

/* Mobile : même barre collée en haut, actions réparties sur toute la largeur (les onglets sont en
   bas de l'écran). */
.album-command--mobile {
  top: 0;
  margin: 8px -20px 0; /* compense le px-5 de la page : pleine largeur de l'écran */
  padding: calc(6px + env(safe-area-inset-top)) 16px 6px;
  border-width: 0 0 1px;
  border-radius: 0;
}

.album-command--mobile .album-command__actions {
  flex: 1;
  justify-content: space-between;
  gap: 4px;
}

/* Like / commentaires (mobile) : rangée à part, qui défile avec la page. */
.album-command__social--mobile {
  margin-top: 12px;
}

/* Panneau du bas (mobile). */
.album-sheet {
  position: relative;
  padding: 0 0 calc(12px + env(safe-area-inset-bottom));
  overflow: hidden;
  border-radius: var(--pm-radius-xl) var(--pm-radius-xl) 0 0 !important;
}

/* Poignée posée sur le bandeau du titre. */
.album-sheet__handle {
  position: absolute;
  top: 8px;
  left: 50%;
  width: 36px;
  height: 4px;
  transform: translateX(-50%);
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
}

/* Bandeau primary sur toute la largeur, titre centré. */
.album-sheet__title {
  padding: 22px 20px 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-lg);
  font-weight: 800;
  text-align: center;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.album-sheet__body {
  max-height: 70vh;
  overflow-y: auto;
}

.album-sheet__group {
  padding: 6px 8px;
}

.album-sheet__group + .album-sheet__group {
  border-top: 1px solid rgba(var(--v-border-color), var(--pm-alpha-12));
}

.album-sheet__group-title {
  padding: 6px 12px 2px;
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.album-sheet__hint {
  margin: 0;
  padding: 0 12px 4px;
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.album-sheet__item {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 48px;
  padding: 0 12px;
  border: none;
  border-radius: var(--pm-radius-md);
  background: none;
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-md);
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.album-sheet__item:active {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.album-sheet__item:disabled {
  opacity: var(--pm-alpha-50);
}

.album-sheet__item--active {
  color: rgb(var(--v-theme-primaryText));
}

.album-sheet__item--danger {
  color: rgb(var(--v-theme-error));
}
</style>
