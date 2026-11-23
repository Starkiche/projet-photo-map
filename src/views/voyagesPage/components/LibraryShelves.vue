<template>
  <!-- Bibliothèque d'albums. Chaque étage = une étiquette et une seule rangée d'albums posés de face,
       qu'on fait défiler de côté (même rangement quelle que soit la largeur de l'écran). PC : un meuble
       en bois, la planche et l'étiquette de l'étage restent en place pendant que les albums défilent,
       flèches aux bords quand la rangée déborde. Écran étroit (< 560 px, container query) : meuble
       aux bords plus fins, rangées posées sur une planche, défilement au doigt. Mode « Ranger » (propriétaire) :
       PC, glisser-déposer des albums et des étages ; téléphone, boutons à la place (album d'une place
       à gauche / à droite, étage vers le haut / le bas). Partout : ajout, retrait, étiquettes,
       « Placer dans un étage ». -->
  <div class="lib" :class="{ 'lib--arranging': arranging }">
    <div class="lib-case">
      <draggable
        :list="library.shelves"
        item-key="id"
        group="library-shelves"
        handle=".lib-shelf__handle"
        :disabled="!canDrag"
        :animation="180"
        class="lib-shelves"
      >
        <template #item="{ element: shelf, index }">
          <section class="lib-shelf">
            <div v-if="arranging" class="lib-shelf__tools">
              <template v-if="mobile">
                <PmIconBtn :icon="mdiArrowUp" label="Monter l'étage" variant="frost" size="sm" :disabled="index === 0" @click="moveShelf(index, -1)" />
                <PmIconBtn
                  :icon="mdiArrowDown"
                  label="Descendre l'étage"
                  variant="frost"
                  size="sm"
                  :disabled="index === library.shelves.length - 1"
                  @click="moveShelf(index, 1)"
                />
              </template>
              <PmIconBtn v-else class="lib-shelf__handle" :icon="mdiDragVertical" label="Déplacer l'étage" variant="frost" size="sm" />
              <span class="flex-grow-1" />
              <PmIconBtn :icon="mdiPlus" label="Ajouter un étage en dessous" variant="frost" size="sm" @click="addShelf(index + 1)" />
              <PmIconBtn :icon="mdiTrashCanOutline" label="Retirer l'étage (ses albums passent dans « Non rangés », ses objets dans « Objets à exposer »)" variant="frost" size="sm" tone="danger" @click="removeShelf(index)" />
            </div>
            <!-- En mode « Ranger », un emplacement libre en fin de rangée reçoit les albums déposés. -->
            <div :ref="(el) => setScroller(shelf.id, el)" class="lib-scroll" @scroll.passive="updateArrows(shelf.id)">
              <draggable
                :list="shelf.items"
                item-key="key"
                :group="SHELF_GROUP"
                draggable=".lib-card"
                :disabled="!canDrag"
                :animation="180"
                ghost-class="lib-ghost"
                filter=".lib-move-btn"
                :prevent-on-filter="false"
                class="lib-row"
              >
                <template #item="{ element: item, index: itemIndex }">
                  <LibraryAlbumCard
                    v-if="item.kind === 'album'"
                    :data-item-key="item.key"
                    data-kind="album"
                    :voyage="item.voyage"
                    :is-own-profile="isOwnProfile"
                    :selectable="selectable"
                    :selected="selectedIds.has(item.voyage.id)"
                    :selection-mode="selectedIds.size > 0"
                    :dimmed="isDimmed(item.voyage)"
                    :arranging="arranging"
                    :compact="mobile"
                    @image-settled="emit('image-settled')"
                    @voyage-updated="(v) => emit('voyage-updated', v)"
                    @toggle-select="emit('toggle-select', item.voyage.id)"
                    @long-press="emit('long-press', item.voyage.id)"
                  >
                    <template #actions>
                      <div class="lib-card-tools">
                        <PmIconBtn
                          v-if="mobile"
                          :icon="mdiChevronLeft"
                          label="Décaler d'une place à gauche"
                          variant="frost"
                          size="sm"
                          :disabled="itemIndex === 0"
                          @click="shiftItem(shelf.items, itemIndex, -1)"
                        />
                        <LibraryMoveMenu :shelves="library.shelves" :current-id="shelf.id" @move="(target) => moveItem(item, target)" />
                        <PmIconBtn
                          v-if="mobile"
                          :icon="mdiChevronRight"
                          label="Décaler d'une place à droite"
                          variant="frost"
                          size="sm"
                          :disabled="itemIndex === shelf.items.length - 1"
                          @click="shiftItem(shelf.items, itemIndex, 1)"
                        />
                      </div>
                    </template>
                  </LibraryAlbumCard>
                  <LibraryObject
                    v-else
                    :data-item-key="item.key"
                    data-kind="object"
                    :object="item.object"
                    :arranging="arranging"
                   
                  >
                    <template #actions>
                      <div class="lib-card-tools">
                        <PmIconBtn
                          v-if="mobile"
                          :icon="mdiChevronLeft"
                          label="Décaler d'une place à gauche"
                          variant="frost"
                          size="sm"
                          :disabled="itemIndex === 0"
                          @click="shiftItem(shelf.items, itemIndex, -1)"
                        />
                        <LibraryMoveMenu :shelves="library.shelves" :current-id="shelf.id" kind="object" compact @move="(target) => moveItem(item, target)" />
                        <PmIconBtn
                          v-if="mobile"
                          :icon="mdiChevronRight"
                          label="Décaler d'une place à droite"
                          variant="frost"
                          size="sm"
                          :disabled="itemIndex === shelf.items.length - 1"
                          @click="shiftItem(shelf.items, itemIndex, 1)"
                        />
                      </div>
                    </template>
                  </LibraryObject>
                </template>
                <template #footer>
                  <span v-if="arranging" class="lib-slot" aria-hidden="true" />
                </template>
              </draggable>
            </div>
            <PmIconBtn v-if="arrows[shelf.id]?.left" class="lib-arrow lib-arrow--left" :icon="mdiChevronLeft" label="Albums précédents" variant="frost" @click="scrollRow(shelf.id, -1)" />
            <PmIconBtn v-if="arrows[shelf.id]?.right" class="lib-arrow lib-arrow--right" :icon="mdiChevronRight" label="Albums suivants" variant="frost" @click="scrollRow(shelf.id, 1)" />
            <div class="lib-plate">
              <input
                v-if="arranging"
                :id="`lib-label-${shelf.id}`"
                v-model="shelf.label"
                class="lib-plate__input"
                maxlength="40"
                placeholder="Sans étiquette"
                aria-label="Étiquette de l'étage"
              />
              <template v-else>
                <span class="lib-plate__label">{{ shelf.label || 'Sans étiquette' }}</span>
                <span v-if="albumCount(shelf)" class="lib-plate__count">{{ albumCount(shelf) }}</span>
              </template>
            </div>
          </section>
        </template>
      </draggable>

      <div v-if="arranging" class="lib-add-bar">
        <PmBtn variant="outline" size="sm" :icon="mdiPlus" text="Ajouter un étage" @click="addShelf(library.shelves.length)" />
        <!-- Catalogue de la déco (premium) : l'objet choisi arrive dans « Objets à exposer ». -->
        <v-menu location="top center" :offset="6">
          <template #activator="{ props: menuProps }">
            <PmBtn v-bind="menuProps" variant="outline" size="sm" :icon="mdiFlowerOutline" text="Ajouter un objet" />
          </template>
          <v-list density="compact" class="lib-deco-menu">
            <v-list-subheader>Déco Premium</v-list-subheader>
            <v-list-item
              v-for="entry in DECO_CATALOG"
              :key="entry.type"
              :title="entry.label"
              :subtitle="entry.hint"
              :prepend-icon="entry.icon"
              :append-icon="canDecorate ? undefined : mdiLockOutline"
              @click="addDeco(entry.type)"
            />
            <template v-if="!canDecorate">
              <v-divider class="my-1" />
              <div class="lib-deco-menu__upsell">
                Réservé aux abonnés Premium.
                <PmBtn variant="text" size="sm" text="Découvrir Premium" :to="{ name: RouteName.PREMIUM }" />
              </div>
            </template>
          </v-list>
        </v-menu>
      </div>

      <section v-if="library.unsorted.length || arranging" class="lib-shelf lib-shelf--unsorted">
        <div :ref="(el) => setScroller(UNSORTED_KEY, el)" class="lib-scroll" @scroll.passive="updateArrows(UNSORTED_KEY)">
          <draggable
            :list="library.unsorted"
            item-key="key"
            :group="UNSORTED_GROUP"
            draggable=".lib-card"
            :disabled="!canDrag"
            :animation="180"
            ghost-class="lib-ghost"
            filter=".lib-move-btn"
            :prevent-on-filter="false"
            class="lib-row"
          >
            <template #item="{ element: item }">
              <LibraryAlbumCard
                :data-item-key="item.key"
                data-kind="album"
                :voyage="item.voyage"
                :is-own-profile="isOwnProfile"
                :selectable="selectable"
                :selected="selectedIds.has(item.voyage.id)"
                :selection-mode="selectedIds.size > 0"
                :dimmed="isDimmed(item.voyage)"
                :arranging="arranging"
                :compact="mobile"
                @image-settled="emit('image-settled')"
                @voyage-updated="(v) => emit('voyage-updated', v)"
                @toggle-select="emit('toggle-select', item.voyage.id)"
                @long-press="emit('long-press', item.voyage.id)"
              >
                <template #actions>
                  <LibraryMoveMenu :shelves="library.shelves" :current-id="null" @move="(target) => moveItem(item, target)" />
                </template>
              </LibraryAlbumCard>
            </template>
          </draggable>
        </div>
        <PmIconBtn v-if="arrows[UNSORTED_KEY]?.left" class="lib-arrow lib-arrow--left" :icon="mdiChevronLeft" label="Albums précédents" variant="frost" @click="scrollRow(UNSORTED_KEY, -1)" />
        <PmIconBtn v-if="arrows[UNSORTED_KEY]?.right" class="lib-arrow lib-arrow--right" :icon="mdiChevronRight" label="Albums suivants" variant="frost" @click="scrollRow(UNSORTED_KEY, 1)" />
        <p v-if="arranging && !library.unsorted.length" class="lib-shelf__hint">Tout est rangé</p>
        <div class="lib-plate">
          <span class="lib-plate__label">{{ unsortedLabel }}</span>
          <span class="lib-plate__count">{{ library.unsorted.length }}</span>
        </div>
      </section>

      <!-- Mode « Ranger » : objets gagnés pas encore exposés, et déco tout juste ajoutée. Jamais montré
           aux visiteurs : un objet qui n'est pas posé sur un étage n'apparaît pas (la déco laissée ici
           n'est pas enregistrée). -->
      <section v-if="arranging" ref="drawerEl" class="lib-shelf lib-shelf--unsorted lib-shelf--drawer">
        <div :ref="(el) => setScroller(DRAWER_KEY, el)" class="lib-scroll" @scroll.passive="updateArrows(DRAWER_KEY)">
          <draggable
            :list="library.drawer"
            item-key="key"
            :group="DRAWER_GROUP"
            draggable=".lib-card"
            :disabled="!canDrag"
            :animation="180"
            ghost-class="lib-ghost"
            filter=".lib-move-btn"
            :prevent-on-filter="false"
            class="lib-row lib-row--drawer"
          >
            <template #item="{ element: item }">
              <LibraryObject :data-item-key="item.key" data-kind="object" :object="item.object" arranging>
                <template #actions>
                  <LibraryMoveMenu :shelves="library.shelves" :current-id="null" kind="object" compact @move="(target) => moveItem(item, target)" />
                </template>
              </LibraryObject>
            </template>
          </draggable>
        </div>
        <PmIconBtn v-if="arrows[DRAWER_KEY]?.left" class="lib-arrow lib-arrow--left" :icon="mdiChevronLeft" label="Objets précédents" variant="frost" @click="scrollRow(DRAWER_KEY, -1)" />
        <PmIconBtn v-if="arrows[DRAWER_KEY]?.right" class="lib-arrow lib-arrow--right" :icon="mdiChevronRight" label="Objets suivants" variant="frost" @click="scrollRow(DRAWER_KEY, 1)" />
        <p v-if="!library.drawer.length" class="lib-shelf__hint">
          {{ hasObjects ? 'Tous vos objets sont exposés' : 'Vos badges et vos voyages vous feront gagner des objets à exposer ici' }}
        </p>
        <p v-else-if="drawerHasDeco" class="lib-shelf__note">La déco laissée ici n'est pas gardée à l'enregistrement.</p>
        <div class="lib-plate">
          <span class="lib-plate__label">Objets à exposer</span>
          <span class="lib-plate__count">{{ library.drawer.length }}</span>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import ModalPickAlbumPhoto from '@/components/app/ModalPickAlbumPhoto.vue'
import useToast from '@/composables/utils/useToast'
import { albumCount, isPremiumObject, newDecoKey, newFrameKey, newLibraryId, objectItem } from '@/helpers/LibraryLayout.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import {
  mdiArrowDown,
  mdiArrowUp,
  mdiChevronLeft,
  mdiChevronRight,
  mdiDragVertical,
  mdiFlowerOutline,
  mdiImageFrame,
  mdiLockOutline,
  mdiPlus,
  mdiSprout,
  mdiTelescope,
  mdiTrashCanOutline
} from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import draggable from 'vuedraggable'
import type { ILibraryDecoType, ILibraryItem, ILibraryResolved } from '../interfaces/ILibraryLayout'
import type { IVoyage } from '../interfaces/IVoyage'
import LibraryAlbumCard from './LibraryAlbumCard.vue'
import LibraryMoveMenu from './LibraryMoveMenu.vue'
import LibraryObject from './LibraryObject.vue'

// Le rangement affiché ; en mode « Ranger », c'est le brouillon que le glisser-déposer modifie.
const library = defineModel<ILibraryResolved>({ required: true })

const props = withDefaults(
  defineProps<{
    arranging?: boolean
    isOwnProfile?: boolean
    selectable?: boolean
    selectedIds?: Set<number>
    isDimmed?: (voyage: IVoyage) => boolean
    unsortedLabel?: string
    // Propriétaire premium : peut ajouter de la déco (catalogue avec cadenas sinon).
    canDecorate?: boolean
  }>(),
  { selectedIds: () => new Set<number>(), isDimmed: () => false, unsortedLabel: 'Non rangés', canDecorate: false }
)

const emit = defineEmits<{
  'image-settled': []
  'voyage-updated': [voyage: IVoyage]
  'toggle-select': [id: number]
  'long-press': [id: number]
}>()

// Téléphone : pas de glisser-déposer en mode « Ranger » (il se battrait avec le défilement au
// doigt), des boutons à la place.
const { mobile } = useDisplay()
const canDrag = computed(() => props.arranging && !mobile.value)

// Glisser-déposer : un étage reçoit albums et objets ; « Non rangés » seulement des albums, le tiroir
// « Objets à exposer » seulement des objets (data-kind posé sur chaque élément).
const kindOf = (el: HTMLElement) => el.dataset.kind
const SHELF_GROUP = { name: 'library-books' }
const UNSORTED_GROUP = { name: 'library-books', put: (_to: unknown, _from: unknown, el: HTMLElement) => kindOf(el) === 'album' }
const DRAWER_GROUP = { name: 'library-books', put: (_to: unknown, _from: unknown, el: HTMLElement) => kindOf(el) === 'object' }

// Au moins un objet (exposé ou non) : texte du tiroir vide.
const hasObjects = computed(
  () => library.value.drawer.length > 0 || library.value.shelves.some((s) => s.items.some((i) => i.kind === 'object'))
)
const isDeco = (item: ILibraryItem) => item.kind === 'object' && isPremiumObject(item.object)
const drawerHasDeco = computed(() => library.value.drawer.some(isDeco))

// ── Déco (premium) ────────────────────────────────────────────────────────────────────────────────
// L'objet choisi arrive en tête du tiroir « Objets à exposer », qu'on fait venir à l'écran.
const DECO_CATALOG: { type: ILibraryDecoType | 'frame'; label: string; hint: string; icon: string }[] = [
  { type: 'frame', label: 'Cadre photo', hint: 'Avec une de vos photos', icon: mdiImageFrame },
  { type: 'plant', label: 'Plante', hint: 'Un peu de verdure', icon: mdiSprout },
  { type: 'spyglass', label: 'Longue-vue', hint: "Pour voir loin, sur son trépied", icon: mdiTelescope }
]
const toast = useToast()
const { open } = useModalStore()
const drawerEl = ref<HTMLElement | null>(null)

const putInDrawer = async (item: ILibraryItem) => {
  library.value.drawer.unshift(item)
  await nextTick()
  drawerEl.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  scrollers.get(DRAWER_KEY)?.scrollTo({ left: 0, behavior: 'smooth' })
}

const addDeco = (type: ILibraryDecoType | 'frame') => {
  if (!props.canDecorate) {
    toast.displayError({ message: 'La déco de la bibliothèque est réservée aux abonnés Premium.' })
    return
  }
  if (type !== 'frame') {
    void putInDrawer(objectItem({ key: newDecoKey(type), type: 'deco', deco: type }))
    return
  }
  open({
    component: ModalPickAlbumPhoto,
    componentProps: {
      kind: 'frame',
      onPickPhoto: (photo: IPhoto) => {
        if (!photo.dbId) return
        const url = photo.url || photo.full
        void putInDrawer(objectItem({ key: newFrameKey(photo.dbId), type: 'frame', photoId: photo.dbId, url }))
      }
    }
  })
}

// ── Défilement des rangées ──────────────────────────────────────────────────────────────────────
// Une flèche par bord tant qu'il reste des albums cachés de ce côté (masquées sur écran étroit, où
// l'on fait défiler au doigt). Recalculées au défilement, au redimensionnement et quand le contenu
// change.
const UNSORTED_KEY = '__unsorted'
const DRAWER_KEY = '__drawer'
const scrollers = new Map<string, HTMLElement>()
const arrows = reactive<Record<string, { left: boolean; right: boolean }>>({})
const resizeObserver = new ResizeObserver((entries) => {
  entries.forEach((entry) => {
    const key = (entry.target as HTMLElement).dataset.libKey
    if (key) updateArrows(key)
  })
})

const updateArrows = (key: string) => {
  const el = scrollers.get(key)
  if (!el) return
  const left = el.scrollLeft > 4
  const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
  const current = arrows[key]
  if (current?.left !== left || current?.right !== right) arrows[key] = { left, right }
}

const setScroller = (key: string, el: unknown) => {
  const previous = scrollers.get(key)
  if (el instanceof HTMLElement) {
    if (previous === el) return
    if (previous) resizeObserver.unobserve(previous)
    el.dataset.libKey = key
    scrollers.set(key, el)
    resizeObserver.observe(el)
    updateArrows(key)
  } else if (previous) {
    resizeObserver.unobserve(previous)
    scrollers.delete(key)
    delete arrows[key]
  }
}

const updateAllArrows = () => scrollers.forEach((_, key) => updateArrows(key))
watch(
  library,
  async () => {
    await nextTick()
    updateAllArrows()
  },
  { deep: true }
)
onBeforeUnmount(() => resizeObserver.disconnect())

// Une flèche fait avancer d'un peu moins d'un écran (le dernier album visible reste en vue).
const scrollRow = (key: string, direction: 1 | -1) => {
  const el = scrollers.get(key)
  el?.scrollBy({ left: direction * Math.max(el.clientWidth * 0.85, 200), behavior: 'smooth' })
}

// ── Rangement ───────────────────────────────────────────────────────────────────────────────────
const NEW_SHELF_LABEL = 'Nouvel étage'

const addShelf = async (at: number) => {
  const id = newLibraryId()
  library.value.shelves.splice(at, 0, { id, label: NEW_SHELF_LABEL, items: [] })
  await nextTick()
  const input = document.getElementById(`lib-label-${id}`) as HTMLInputElement | null
  input?.focus()
  input?.select()
}

// Hors des étages : un album va dans « Non rangés », un objet dans le tiroir (en tête, pour qu'on le voie).
const outsideListOf = (item: ILibraryItem) => (item.kind === 'album' ? library.value.unsorted : library.value.drawer)

// « Placer dans un étage » : l'album ou l'objet quitte sa place et part à la fin de l'étage choisi
// (null = hors des étages).
const moveItem = (item: ILibraryItem, targetId: string | null) => {
  const lists = [...library.value.shelves.map((s) => s.items), library.value.unsorted, library.value.drawer]
  lists.forEach((list) => {
    const at = list.findIndex((i) => i.key === item.key)
    if (at > -1) list.splice(at, 1)
  })
  if (targetId === null) {
    outsideListOf(item).unshift(item)
    return
  }
  library.value.shelves.find((s) => s.id === targetId)?.items.push(item)
}

// Téléphone : un album ou un objet d'une place à gauche / à droite dans son étage ; la rangée le
// suit (un seul album visible à la fois).
const shiftItem = async (items: ILibraryItem[], index: number, direction: 1 | -1) => {
  const target = index + direction
  if (target < 0 || target >= items.length) return
  const [item] = items.splice(index, 1)
  if (!item) return
  items.splice(target, 0, item)
  await nextTick()
  document
    .querySelector(`.lib [data-item-key="${item.key}"]`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
}

// Téléphone : un étage monté / descendu d'un cran.
const moveShelf = (index: number, direction: 1 | -1) => {
  const target = index + direction
  const shelves = library.value.shelves
  if (target < 0 || target >= shelves.length) return
  const [shelf] = shelves.splice(index, 1)
  if (shelf) shelves.splice(target, 0, shelf)
}

// Un étage retiré : ses albums passent dans « Non rangés », ses objets dans le tiroir.
const removeShelf = (index: number) => {
  const [removed] = library.value.shelves.splice(index, 1)
  if (!removed) return
  library.value.unsorted.unshift(...removed.items.filter((i) => i.kind === 'album'))
  library.value.drawer.unshift(...removed.items.filter((i) => i.kind === 'object'))
}
</script>

<style scoped>
/* Mesures d'un étage : marge au-dessus des cartes + carte + planche épaisse (moulure, rosaces,
   consoles). Les cartes sont dessinées à leur taille naturelle (360 × 480, cf. LibraryAlbumCard.vue)
   puis réduites de --lib-zoom. */
.lib {
  /* Taille réelle sur PC (textes lisibles), comme l'ancienne grille. */
  --lib-zoom: 1;
  --lib-card-w: calc(360px * var(--lib-zoom));
  --lib-card-h: calc(480px * var(--lib-zoom));
  --lib-shelf-plank: 22px;
  --lib-corbel-w: 42px;
  --lib-corbel-h: 26px;
  --lib-corbel-left: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 24' preserveAspectRatio='none'%3E%3Cpath d='M0 0H34C31 3 26 4 21 5.5C15 7.5 12 11 10.5 15.5C9.5 19 9 21 6.5 22.5C4.5 23.7 2 24 0 24Z'/%3E%3C/svg%3E");
  --lib-corbel-right: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 24' preserveAspectRatio='none'%3E%3Cpath transform='matrix(-1 0 0 1 34 0)' d='M0 0H34C31 3 26 4 21 5.5C15 7.5 12 11 10.5 15.5C9.5 19 9 21 6.5 22.5C4.5 23.7 2 24 0 24Z'/%3E%3C/svg%3E");
  --lib-pad-top: 26px;
  /* Espace en haut de chaque étage : l'étiquette de l'étage du dessus ne touche pas les livres. */
  --lib-shelf-gap: 24px;

  container-type: inline-size;
  container-name: library;
  padding: 0 16px;
}

/* Téléphone : le meuble va d'un bord à l'autre de l'écran (pas de marge, coins carrés). Media query :
   une container query ne peut pas viser le conteneur lui-même. */
@media (max-width: 559px) {
  .lib {
    padding: 0;
  }

  .lib-case,
  .lib-case::before {
    border-radius: 0;
  }
}

/* Mode « Ranger » : place pour les outils de l'étage au-dessus des cartes. */
.lib--arranging {
  --lib-pad-top: 46px;
}

.lib-case {
  position: relative;
  border: 14px solid rgb(var(--v-theme-pmWoodDark));
  border-top-width: 20px;
  border-radius: var(--pm-radius-xs);
  background-color: rgba(var(--v-theme-pmWood), var(--pm-alpha-18));
  background-image: linear-gradient(
    90deg,
    rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)),
    transparent 6%,
    transparent 94%,
    rgba(var(--v-theme-pmBlack), var(--pm-alpha-12))
  );
  box-shadow:
    var(--pm-shadow-md),
    inset 0 0 0 1px rgb(var(--v-theme-pmWoodDeep));
}

/* Corniche : reflet sur le haut du meuble. */
.lib-case::before {
  content: '';
  position: absolute;
  inset: -20px -14px auto;
  height: 6px;
  border-radius: var(--pm-radius-xs) var(--pm-radius-xs) 0 0;
  background: rgba(var(--v-theme-pmWoodLight), var(--pm-alpha-60));
}

/* Consoles en haut, dans les deux coins du meuble (même forme que sous les planches d'étage). Forme
   donnée par un masque SVG, couleur par le dégradé : elles suivent la palette. */
.lib-case::after,
.lib-shelf::before {
  content: '';
  position: absolute;
  right: 0;
  left: 0;
  z-index: 2;
  height: var(--lib-corbel-h);
  pointer-events: none;
  -webkit-mask:
    var(--lib-corbel-left) left top / var(--lib-corbel-w) var(--lib-corbel-h) no-repeat,
    var(--lib-corbel-right) right top / var(--lib-corbel-w) var(--lib-corbel-h) no-repeat;
  mask:
    var(--lib-corbel-left) left top / var(--lib-corbel-w) var(--lib-corbel-h) no-repeat,
    var(--lib-corbel-right) right top / var(--lib-corbel-w) var(--lib-corbel-h) no-repeat;
}

.lib-case::after {
  top: 0;
  background: linear-gradient(180deg, rgb(var(--v-theme-pmWoodDark)), rgb(var(--v-theme-pmWood)));
}

/* Consoles sous les deux bouts de la planche de chaque étage. Pas sous le dernier (elles mordraient
   sur le bas du meuble) ni en mode « Ranger » (outils des étages). */
.lib-shelf::before {
  bottom: calc(-1 * var(--lib-corbel-h));
  background: linear-gradient(180deg, rgb(var(--v-theme-pmWood)), rgb(var(--v-theme-pmWoodDark)));
}

.lib-shelves:last-child > .lib-shelf:last-child::before,
.lib-shelf--unsorted::before,
.lib--arranging .lib-shelf::before,
.lib--arranging .lib-case::after {
  display: none;
}

/* Un étage. En haut, l'ombre de la planche du dessus. */
.lib-shelf {
  position: relative;
  padding-top: var(--lib-shelf-gap);
  background: linear-gradient(180deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)), transparent 8px);
}

/* Planche de l'étage : toute la largeur, fixe pendant que les albums défilent. Moulure (filet clair,
   rainure sombre) et une rosace à chaque bout. */
.lib-shelf::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  height: var(--lib-shelf-plank);
  pointer-events: none;
  background:
    radial-gradient(circle at 16px 55%, rgb(var(--v-theme-pmWoodLight)) 0 3px, rgb(var(--v-theme-pmWoodDeep)) 3px 4.5px, transparent 5px),
    radial-gradient(circle at calc(100% - 16px) 55%, rgb(var(--v-theme-pmWoodLight)) 0 3px, rgb(var(--v-theme-pmWoodDeep)) 3px 4.5px, transparent 5px),
    linear-gradient(
      180deg,
      rgb(var(--v-theme-pmWoodLight)) 0 3px,
      rgb(var(--v-theme-pmWood)) 3px 6px,
      rgb(var(--v-theme-pmWoodDeep)) 6px 7px,
      rgb(var(--v-theme-pmWoodLight)) 7px 8px,
      rgb(var(--v-theme-pmWood)) 8px calc(100% - 4px),
      rgb(var(--v-theme-pmWoodDark)) calc(100% - 4px) calc(100% - 1px),
      rgb(var(--v-theme-pmWoodDeep)) calc(100% - 1px)
    );
  box-shadow: 0 4px 6px rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
}

/* Rangée défilante (barre de défilement masquée : flèches sur PC, doigt sur téléphone). */
.lib-scroll {
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  scroll-padding-inline: 20px;
  scrollbar-width: none;
}

.lib-scroll::-webkit-scrollbar {
  display: none;
}

/* Les albums d'un étage, sur une seule ligne, posés sur la planche. */
.lib-row {
  display: flex;
  flex-wrap: nowrap;
  gap: 22px;
  width: max-content;
  min-width: 100%;
  min-height: calc(var(--lib-pad-top) + var(--lib-card-h) + var(--lib-shelf-plank));
  padding: var(--lib-pad-top) 20px var(--lib-shelf-plank);
}

.lib-row :deep(.lib-card) {
  scroll-snap-align: start;
}

/* Flèches de défilement, au milieu de la hauteur des albums. */
.lib-arrow {
  position: absolute;
  top: calc(var(--lib-shelf-gap) + var(--lib-pad-top) + var(--lib-card-h) / 2);
  z-index: 3;
  transform: translateY(-50%);
}

.lib-arrow--left {
  left: 8px;
}

.lib-arrow--right {
  right: 8px;
}

/* Emplacement libre en fin de rangée (mode « Ranger »). */
.lib-slot {
  flex: none;
  width: var(--lib-card-w);
  height: var(--lib-card-h);
  border: 2px dashed rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
}

.lib-ghost {
  opacity: var(--pm-alpha-35);
}

.lib-shelf__tools {
  position: absolute;
  top: calc(var(--lib-shelf-gap) + 8px);
  right: 14px;
  left: 14px;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 6px;
}

.lib-shelf__handle {
  cursor: grab;
}

.lib-shelf__hint {
  position: absolute;
  top: calc(var(--lib-shelf-gap) + var(--lib-pad-top));
  right: 20px;
  left: 20px;
  z-index: 1;
  display: grid;
  place-items: center;
  height: var(--lib-card-h);
  margin: 0;
  padding: 12px;
  border: 2px dashed rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
  border-radius: var(--pm-radius-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  text-align: center;
  pointer-events: none;
}

/* Note du tiroir (déco pas encore posée), en haut de la rangée. */
.lib-shelf__note {
  position: absolute;
  top: calc(var(--lib-shelf-gap) + 8px);
  right: 20px;
  left: 20px;
  z-index: 3;
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-xs);
  font-weight: 600;
  text-align: center;
  pointer-events: none;
}

.lib-deco-menu {
  min-width: 240px;
}

.lib-deco-menu__upsell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
  padding: 4px 16px 6px;
  font-size: var(--pm-text-xs);
}

.lib-add-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  padding: 10px 12px;
  border-block: 1px solid rgb(var(--v-theme-pmWoodDeep));
  background: rgb(var(--v-theme-surface));
}

/* Étiquette vissée au milieu de la planche de l'étage. */
.lib-plate {
  position: absolute;
  bottom: -1px;
  left: 50%;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 24px);
  padding: 3px 12px;
  border: 1px solid rgb(var(--v-theme-pmGold));
  border-radius: var(--pm-radius-xs);
  background: rgb(var(--v-theme-pmParchment));
  color: rgb(var(--v-theme-pmUmber));
  box-shadow: var(--pm-shadow-sm);
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-md);
  font-weight: 600;
  white-space: nowrap;
  transform: translateX(-50%);
}

.lib-plate:focus-within {
  box-shadow: var(--pm-ring-focus);
}

.lib-plate__label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.lib-plate__count {
  font-family: inherit;
  font-size: var(--pm-text-2xs);
  opacity: var(--pm-alpha-75);
  font-variant-numeric: tabular-nums;
}

.lib-plate__input {
  width: 180px;
  max-width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: center;
}

.lib-shelf--unsorted .lib-plate {
  border-style: dashed;
  font-style: italic;
}

/* Boutons posés sur la carte en mode « Ranger » (décaler, « Placer dans un étage »). */
.lib-card-tools {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Écran étroit : meuble aux bords plus fins (fond, corniche et consoles restent), étages empilés en
   rangées défilantes posées sur une planche, étiquette au milieu de la planche (hors de la rangée qui
   défile : elle reste centrée sur l'écran). */
@container library (max-width: 559px) {
  .lib-case {
    display: flex;
    flex-direction: column;
    gap: var(--lib-mobile-gap);
    padding: 24px 0 16px;
    border-width: 8px;
    border-top-width: 12px;

    /* Redéclarées ici : une variable calculée sur .lib ne suit pas un --lib-zoom changé plus bas. */
    /* Un album à la fois dans la rangée (le suivant dépasse au bord), textes presque à taille réelle ;
       cartes allégées (mode compact de VoyageCard : sans lieux, thèmes ni résumé). */
    --lib-zoom: 0.8;
    --lib-card-w: calc(360px * var(--lib-zoom));
    --lib-card-h: calc(480px * var(--lib-zoom));
    /* Consoles plus petites ; l'écart entre deux étages leur laisse la place sous la planche. */
    --lib-corbel-w: 30px;
    --lib-corbel-h: 20px;
    --lib-mobile-gap: 30px;
  }

  .lib-shelves {
    display: flex;
    flex-direction: column;
    gap: var(--lib-mobile-gap);
  }

  /* Corniche à l'épaisseur du bord du haut. */
  .lib-case::before {
    inset: -12px -8px auto;
    height: 4px;
  }

  /* Consoles gardées (coins du haut, sous chaque planche) ; la planche du PC est remplacée par celle
     dessinée sous la rangée (.lib-scroll). */
  .lib-shelf::after,
  .lib-arrow,
  .lib-slot {
    display: none;
  }

  .lib-shelf {
    display: flex;
    flex-direction: column;
    padding-top: 0;
    background: none;
  }

  .lib-scroll {
    scroll-padding-inline: 8px;
    background: linear-gradient(
        180deg,
        rgb(var(--v-theme-pmWoodLight)),
        rgb(var(--v-theme-pmWood)) 25%,
        rgb(var(--v-theme-pmWood)) 70%,
        rgb(var(--v-theme-pmWoodDark))
      )
      left bottom / 100% 16px no-repeat;
  }

  .lib-row {
    gap: 14px;
    min-height: 0;
    padding: 4px 8px 16px;
  }

  /* Le bas de l'étage reste celui de la planche (les consoles s'y accrochent) : l'étiquette est posée
     dessus en débordant vers le bas, son haut 20 px au-dessus du bas de la planche. */
  .lib-plate {
    bottom: 0;
    max-width: calc(100% - 2 * var(--lib-corbel-w) - 16px);
    transform: translate(-50%, calc(100% - 20px));
  }

  .lib-shelf__note {
    position: static;
    order: -1;
    margin: 0 8px 6px;
  }

  /* Au-dessus de la rangée, pour que la planche reste le bas de l'étage. */
  .lib-shelf__hint {
    position: static;
    order: -1;
    height: auto;
    margin: 0 8px 8px;
  }

  /* Mode « Ranger » : outils de l'étage au-dessus de la rangée, pas sur les cartes. */
  .lib-shelf__tools {
    position: static;
    order: -2;
    padding: 0 8px 6px;
  }
}
</style>
