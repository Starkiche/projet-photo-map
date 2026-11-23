<template>
  <!-- Barre d'action de la liste d'albums, affichée dès qu'au moins un album est sélectionné (case à
       cocher sur PC, appui long sur mobile). Même principe que la barre de commande du détail d'un
       album (AlbumCommandBar.vue) : collée en haut au défilement. Un seul album : toutes ses actions ;
       plusieurs : suppression groupée. -->
  <div class="voyages-selection" :class="{ 'voyages-selection--mobile': mobile }" role="toolbar" aria-label="Actions sur la sélection">
    <PmIconBtn :icon="mdiClose" label="Annuler la sélection" tone="light" size="md" @click="emit('clear')" />
    <span class="voyages-selection__count">{{ countLabel }}</span>
    <span class="flex-grow-1" />
    <PmIconBtn
      v-for="action in actions"
      :key="action.key"
      :icon="action.icon"
      :label="action.label"
      size="md"
      tone="light"
      @click="action.onClick()"
    />
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import type { IArcAction } from '@/components/app/ArcActionMenu.vue'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import ModalConfirmAlbumZip from '@/views/voyagePage/components/ModalConfirmAlbumZip.vue'
import ModalDuplicateVoyage from '@/views/voyagePage/components/ModalDuplicateVoyage.vue'
import ModalEditVoyage from '@/views/voyagePage/components/ModalEditVoyage.vue'
import ModalShareAlbum from '@/views/voyagePage/components/ModalShareAlbum.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'
import {
  mdiBookshelf,
  mdiClose,
  mdiContentDuplicate,
  mdiDownloadOutline,
  mdiPalette,
  mdiPencil,
  mdiShareVariantOutline,
  mdiTrashCanOutline
} from '@mdi/js'
import { computed } from 'vue'
import { useDisplay } from 'vuetify'
import type { IVoyage } from '../interfaces/IVoyage'
import ModalDeleteVoyage from './ModalDeleteVoyage.vue'
import ModalDeleteVoyages from './ModalDeleteVoyages.vue'
import ModalSpineCustomizer from './ModalSpineCustomizer.vue'

const props = defineProps<{
  selected: IVoyage[]
  // Liste du profil de l'utilisateur connecté (sinon aucune action de gestion).
  isOwnProfile: boolean
}>()

const emit = defineEmits<{
  clear: []
  'voyage-updated': [voyage: IVoyage]
  'voyages-deleted': [ids: number[]]
  // « Déplacer vers… » : la page ouvre le choix de l'étage (bibliothèque, LibraryShelves.vue).
  'move-to-shelf': []
}>()

const { mobile } = useDisplay()
const { open } = useModalStore()
const authStore = useAuthStore()

// Mêmes règles que l'ancien menu de la carte : gérer = créateur de l'album sur son profil ;
// supprimer = ça, ou admin (modération).
const isAlbumCreator = (voyage: IVoyage) => !voyage.ownerUsername || voyage.ownerUsername === authStore.currentUsername
const canEdit = (voyage: IVoyage) => props.isOwnProfile && isAlbumCreator(voyage)
const canDelete = (voyage: IVoyage) => authStore.isAdmin || canEdit(voyage)

const countLabel = computed(() => {
  const n = props.selected.length
  return n === 1 ? '1 album' : `${n} albums`
})

const actions = computed<IArcAction[]>(() => {
  const list: IArcAction[] = []
  const [voyage] = props.selected
  if (!voyage) return list

  // Ranger sur un autre étage de sa bibliothèque (y compris un album partagé qu'on y affiche).
  if (props.isOwnProfile) {
    list.push({ key: 'move', label: 'Déplacer vers un étage', icon: mdiBookshelf, onClick: () => emit('move-to-shelf') })
  }

  if (props.selected.length === 1) {
    if (canEdit(voyage)) {
      list.push({
        key: 'edit',
        label: "Modifier les infos de l'album",
        icon: mdiPencil,
        onClick: () =>
          open({
            component: ModalEditVoyage,
            componentProps: { voyage, onModified: (updated: IVoyage) => emit('voyage-updated', updated) }
          })
      })
      list.push({
        key: 'customize',
        label: "Personnaliser l'album",
        icon: mdiPalette,
        onClick: () =>
          open({
            component: ModalSpineCustomizer,
            componentProps: { voyage, onUpdated: (updated: IVoyage) => emit('voyage-updated', updated) }
          })
      })
      list.push({
        key: 'duplicate',
        label: "Dupliquer l'album",
        icon: mdiContentDuplicate,
        onClick: () =>
          open({
            component: ModalDuplicateVoyage,
            componentProps: {
              voyage,
              photoCount: voyage.photoCount ?? 0,
              onDuplicated: (created: IVoyage) =>
                router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: created.folder } })
            }
          })
      })
      list.push({
        key: 'share',
        label: "Partager l'album",
        icon: mdiShareVariantOutline,
        onClick: () => open({ component: ModalShareAlbum, componentProps: { voyage } })
      })
      if (voyage.photoCount) {
        list.push({
          key: 'download',
          label: "Télécharger l'album",
          icon: mdiDownloadOutline,
          onClick: () => open({ component: ModalConfirmAlbumZip, componentProps: { voyage } })
        })
      }
    }
    if (canDelete(voyage)) {
      list.push({
        key: 'delete',
        label: "Supprimer l'album",
        icon: mdiTrashCanOutline,
        danger: true,
        onClick: () =>
          open({
            component: ModalDeleteVoyage,
            componentProps: {
              voyageId: voyage.id,
              voyageTitle: voyage.title,
              folder: voyage.folder,
              onDeleted: () => emit('voyages-deleted', [voyage.id])
            }
          })
      })
    }
    return list
  }

  // Sélection multiple : suppression groupée, seulement si chaque album peut être supprimé.
  if (props.selected.every(canDelete)) {
    list.push({
      key: 'delete',
      label: 'Supprimer les albums sélectionnés',
      icon: mdiTrashCanOutline,
      danger: true,
      onClick: () =>
        open({
          component: ModalDeleteVoyages,
          componentProps: { voyages: props.selected, onDeleted: (ids: number[]) => emit('voyages-deleted', ids) }
        })
    })
  }
  return list
})
</script>

<style scoped>
/* Collée en haut au défilement, bande flottante floutée comme AlbumCommandBar.vue. */
.voyages-selection {
  position: sticky;
  /* Sous le bandeau « Albums de B » s'il est affiché (sélection d'un admin chez quelqu'un d'autre). */
  top: calc(12px + var(--profile-bar-h, 0px));
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 16px 16px;
  padding: 6px 8px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-md);
}

.voyages-selection__count {
  font-size: var(--pm-text-lg);
  font-weight: 700;
  white-space: nowrap;
}

/* Mobile : bande pleine largeur collée au bord haut de l'écran. */
.voyages-selection--mobile {
  top: 0;
  gap: 4px;
  margin: 0 0 12px;
  /* Même hauteur que la barre recherche + filtres (8 + 44 + 8 px, VoyagesListPage.vue). */
  box-sizing: border-box;
  min-height: calc(60px + env(safe-area-inset-top));
  padding: calc(8px + env(safe-area-inset-top)) 12px 8px;
  border-radius: 0;
}
</style>
