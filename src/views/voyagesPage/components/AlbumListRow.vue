<template>
  <div
    class="album-row"
    :class="{ 'album-row--selected': selected, 'album-row--selecting': selectionMode, 'album-row--tile': tile || mobile }"
    v-bind="selectionHandlers"
  >
    <RouterLink :to="{ name: RouteName.VOYAGE_CONSULT, params: { folder: voyage.folder } }" class="album-row__link" @click="setSelectedVoyage(voyage)">
      <img
        ref="coverEl"
        :src="near ? coverSrc : undefined"
        alt=""
        class="album-row__cover"
        :fetchpriority="eager ? 'high' : 'auto'"
        decoding="async"
        @error="coverFailed = true"
      />
      <span class="album-row__body">
        <span class="album-row__heading">
          <span class="album-row__title">{{ voyage.title }}</span>
          <v-icon v-if="voyage.isShared" :icon="mdiAccountMultipleOutline" size="16" class="album-row__badge" title="Album partagé" aria-label="Album partagé" />
          <v-icon :icon="visibility.icon" :color="visibility.color" size="16" class="album-row__badge" :title="visibility.label" :aria-label="visibility.label" />
        </span>
        <span v-if="dates" class="album-row__meta album-row__dates">{{ dates }}</span>
        <span v-if="shortPeriod" class="album-row__meta album-row__period">{{ shortPeriod }}</span>
        <span v-if="places" class="album-row__meta album-row__places">{{ places }}</span>
      </span>
      <span class="album-row__side">
        <span class="album-row__count">
          {{ photoCountLabel }}<template v-if="sizeMb !== undefined"> · {{ formatStorageSize(sizeMb) }}</template>
        </span>
      </span>
    </RouterLink>
    <PmIconBtn
      v-if="selectable"
      :icon="selected ? mdiCheckCircle : mdiCircleOutline"
      :label="selected ? 'Désélectionner l\'album' : 'Sélectionner l\'album'"
      tone="primary"
      variant="frost"
      size="sm"
      class="album-row__check"
      :aria-pressed="selected"
      @click.stop="emit('toggle-select')"
    />
  </div>
</template>

<script setup lang="ts">
// Album de la page Albums (VoyagesListPage.vue). Sélection : case au survol sur PC, appui long sur mobile.
// Tuile (toujours sur téléphone, deux par ligne ; partout dans une ligne défilante, AlbumsRow.vue) :
// couverture en haut, titre, période au mois près, sans les lieux.
import noPhotoImg from '@/assets/images/no-photo.png'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useLongPressSelect } from '@/composables/utils/useLongPressSelect'
import { useNearViewport } from '@/composables/utils/useNearViewport'
import { formatStorageSize } from '@/constants/plans'
import { formatPhotoDate, formatShortPeriod } from '@/helpers/Date.helper'
import RouteName from '@/router/RouteName'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import {
  mdiAccountMultipleOutline,
  mdiCheckCircle,
  mdiCircleOutline,
  mdiLockOpenOutline,
  mdiLockOpenVariantOutline,
  mdiLockOutline
} from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'
import type { IVoyage } from '../interfaces/IVoyage'

const props = defineProps<{
  voyage: IVoyage
  // Affiché en tuile même sur grand écran.
  tile?: boolean
  // Place occupée par ses photos sur le stockage, en Mo (absent tant qu'elle n'est pas chargée).
  sizeMb?: number
  selectable?: boolean
  selected?: boolean
  // Au moins un album est sélectionné : un clic (dé)sélectionne au lieu d'ouvrir l'album.
  selectionMode?: boolean
  // Parmi les premières lignes : couverture chargée dès l'ouverture de la page.
  eager?: boolean
}>()

const emit = defineEmits<{
  'toggle-select': []
  'long-press': []
}>()

const { mobile } = useDisplay()
const { setSelectedVoyage } = useFilterVoyagesStore()

const selectionHandlers = useLongPressSelect({
  enabled: () => !!props.selectable,
  selectionMode: () => !!props.selectionMode,
  ignoreSelector: '.album-row__check',
  onLongPress: () => emit('long-press'),
  onToggle: () => emit('toggle-select')
})

// Couverture : tout de suite pour les premières lignes, sinon à deux écrans d'avance (useNearViewport),
// pour qu'elle soit là même en défilant vite sans télécharger celles qu'on n'atteindra pas.
const coverEl = ref<HTMLImageElement | null>(null)
const near = useNearViewport(coverEl, () => !!props.eager)
const coverFailed = ref(false)
const coverSrc = computed(() =>
  coverFailed.value || !props.voyage.picture ? noPhotoImg : (props.voyage.coverThumb ?? props.voyage.picture)
)

const dates = computed(() => {
  const start = formatPhotoDate(props.voyage.startDate)
  const end = formatPhotoDate(props.voyage.endDate)
  if (!start || !end || start === end) return start || end
  return `${start} — ${end}`
})

const shortPeriod = computed(() => formatShortPeriod(props.voyage.startDate, props.voyage.endDate))

// Lieux de l'album, sinon ses pays.
const places = computed(() => {
  const locations = props.voyage.locations ?? []
  return (locations.length ? locations : (props.voyage.countries ?? [])).join(', ')
})

const photoCountLabel = computed(() => {
  const count = props.voyage.photoCount ?? 0
  return `${count} photo${count > 1 ? 's' : ''}`
})

// Mêmes badges que la carte d'album (VoyageCard.vue).
const VISIBILITY = {
  public: { icon: mdiLockOpenVariantOutline, color: 'success', label: 'Public' },
  followers: { icon: mdiLockOpenOutline, color: 'warning', label: 'Abonnés seulement' },
  private: { icon: mdiLockOutline, color: 'error', label: 'Privé' }
} as const
const visibility = computed(() => VISIBILITY[props.voyage.visibility as keyof typeof VISIBILITY] ?? VISIBILITY.public)
</script>

<style scoped>
.album-row {
  position: relative;
  display: flex;
  align-items: center;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  /* Bordure verte (primary) de 2 px avec ombre ; 3 px une fois sélectionné. */
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary)), var(--pm-shadow-md);
  transition: box-shadow 0.15s ease;
}

.album-row--selected,
.album-row--selected:hover {
  box-shadow: 0 0 0 3px rgb(var(--v-theme-primary));
}

.album-row__link {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 8px 12px 8px 8px;
  color: inherit;
  text-decoration: none;
}

.album-row__link:focus-visible {
  outline: none;
  border-radius: var(--pm-radius-md);
  box-shadow: var(--pm-ring-focus);
}

.album-row__cover {
  flex-shrink: 0;
  width: 72px;
  height: 72px;
  border-radius: var(--pm-radius-sm);
  object-fit: cover;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.album-row__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

/* Titre (coupé si trop long) suivi des icônes album partagé et visibilité, toujours visibles. */
.album-row__heading {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.album-row__badge {
  flex-shrink: 0;
}

.album-row__title {
  min-width: 0;
  overflow: hidden;
  font-size: var(--pm-text-lg);
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.album-row__meta {
  overflow: hidden;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.album-row__side {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
}

/* Case de sélection : au survol sur PC, toujours visible pendant une sélection. Sur téléphone, la
   sélection démarre par un appui long. */
.album-row__check {
  flex-shrink: 0;
  margin-right: 8px;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.album-row:hover .album-row__check,
.album-row--selecting .album-row__check,
.album-row__check:focus-visible {
  opacity: 1;
}

@media (hover: none) {
  .album-row:not(.album-row--selecting) .album-row__check {
    display: none;
  }
}

/* Période courte : tuiles seulement. */
.album-row__period {
  display: none;
}

/* Tuile (deux par ligne sur téléphone, cf. .albums-list dans VoyagesListPage.vue, ou ligne défilante). */
.album-row--tile {
  align-items: stretch;
}

.album-row--tile .album-row__link {
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  padding: 0;
}

.album-row--tile .album-row__cover {
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  border-radius: var(--pm-radius-md) var(--pm-radius-md) 0 0;
}

.album-row--tile .album-row__body {
  padding: 8px 10px 4px;
}

.album-row--tile .album-row__title {
  font-size: var(--pm-text-md);
}

.album-row--tile .album-row__dates,
.album-row--tile .album-row__places {
  display: none;
}

.album-row--tile .album-row__period {
  display: block;
  font-size: var(--pm-text-xs);
}

.album-row--tile .album-row__side {
  flex-direction: row;
  padding: 0 10px 8px;
}

/* Case posée sur la couverture, en haut à droite. */
.album-row--tile .album-row__check {
  position: absolute;
  top: 6px;
  right: 6px;
  margin: 0;
}
</style>
