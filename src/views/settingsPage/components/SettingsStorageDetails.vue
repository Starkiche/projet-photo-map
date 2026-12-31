<template>
  <!-- Paramètres › Stockage utilisé : place utilisée sur le quota avec sa répartition par type de
       fichier, ce qui compte (et ne compte pas), puis chaque album du plus lourd au plus léger. Styles
       communs : settingsSections.scss. -->
  <section class="settings-section">
    <header class="settings-section__header">
      <span class="settings-section__icon"><v-icon :icon="mdiDatabaseOutline" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Stockage utilisé</h2>
        <p class="settings-section__subtitle">Ce qui prend de la place sur votre compte, et pourquoi.</p>
      </div>
    </header>

    <div v-if="loadFailed" class="settings-card">
      <div class="settings-card__body d-flex flex-column align-center ga-3 text-center">
        <span>Impossible de charger votre stockage.</span>
        <PmBtn variant="outline" size="sm" text="Réessayer" :icon="mdiRefresh" @click="load" />
      </div>
    </div>

    <div v-else-if="!details || !usage" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" aria-label="Chargement du stockage" />
    </div>

    <template v-else>
      <!-- Bilan : utilisé / quota, barre par type de fichier et sa légende -->
      <div class="settings-card">
        <div class="settings-card__body storage-hero">
          <div class="d-flex align-end justify-space-between flex-wrap ga-2">
            <div>
              <span class="storage-hero__used">{{ formatStorageSize(usage.usedMb) }}</span>
              <span class="storage-hero__quota"> sur {{ formatStorageSize(usage.quotaMb) }}</span>
            </div>
            <span class="storage-hero__free" :class="{ 'storage-hero__free--low': usedPct >= 90 }">{{ freeLabel }}</span>
          </div>

          <div class="storage-hero__bar" role="img" :aria-label="`${Math.round(usedPct)} % du stockage utilisé`">
            <span v-for="kind in kinds" :key="kind.label" class="storage-hero__segment" :style="{ flexGrow: kind.mb, background: kind.color }" />
            <span class="storage-hero__rest" :style="{ flexGrow: freeMb }" />
          </div>

          <ul v-if="kinds.length" class="storage-hero__legend">
            <li v-for="kind in kinds" :key="kind.label">
              <span class="storage-hero__dot" :style="{ background: kind.color }" />
              <span class="flex-grow-1">{{ kind.label }}</span>
              <strong>{{ formatStorageSize(kind.mb) }}</strong>
            </li>
          </ul>

          <PmBtn
            v-if="!planStore.isPremium"
            variant="outline"
            size="sm"
            class="align-self-start"
            :icon="mdiCrownOutline"
            :text="`Passer à ${formatStorageSize(PLAN_LIMITS.premium.storageMb)} avec Premium`"
            :to="{ name: RouteName.PREMIUM }"
          />
        </div>
      </div>

      <!-- Explication -->
      <div class="settings-card-label">Ce qui compte</div>
      <div class="settings-card">
        <p class="settings-card__body storage-intro">
          Une photo ajoutée à un album est enregistrée en plusieurs fichiers. Votre stockage est la place réelle de tous ces fichiers, plus
          les photos de vos adresses.
        </p>
        <div v-for="item in COUNTED" :key="item.label" class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="item.icon" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">{{ item.label }}</span>
            <span class="storage-detail">{{ item.detail }}</span>
          </span>
        </div>
      </div>

      <div class="settings-card-label">Ce qui ne compte pas</div>
      <div class="settings-card">
        <ul class="settings-card__body storage-free">
          <li v-for="text in NOT_COUNTED" :key="text">
            <v-icon :icon="mdiCheck" size="18" color="primaryText" />
            <span>{{ text }}</span>
          </li>
        </ul>
      </div>

      <p class="storage-tip">
        <v-icon :icon="mdiLightbulbOutline" size="20" />
        <span>
          Supprimer une photo libère sa place tout de suite. Après un ajout ou une retouche, le chiffre exact est mis à jour au bout de
          quelques minutes.
        </span>
      </p>

      <!-- Albums, du plus lourd au plus léger -->
      <div class="settings-card-label">Vos albums, du plus lourd au plus léger</div>
      <div class="settings-card">
        <p v-if="!details.albums.length" class="settings-card__body settings-item__hint ma-0">Aucune photo dans vos albums pour le moment.</p>
        <router-link
          v-for="album in visibleAlbums"
          :key="album.folder"
          :to="{ name: RouteName.VOYAGE_CONSULT, params: { folder: album.folder } }"
          class="settings-item storage-album"
        >
          <span class="storage-album__cover">
            <v-icon :icon="mdiImageMultipleOutline" size="20" />
            <img v-if="album.cover" :src="album.cover" alt="" loading="lazy" @error="($event.target as HTMLImageElement).hidden = true" />
          </span>
          <span class="settings-item__text">
            <span class="d-flex align-baseline ga-3">
              <span class="settings-item__label text-truncate flex-grow-1">{{ album.title }}</span>
              <strong class="storage-album__size">{{ formatStorageSize(album.usedMb) }}</strong>
            </span>
            <v-progress-linear
              :model-value="(album.usedMb / maxMb) * 100"
              :aria-label="`Place de l'album ${album.title}`"
              color="primary"
              rounded
              height="6"
              class="my-1"
            />
            <span class="settings-item__hint">{{ album.photoCount }} {{ album.photoCount > 1 ? 'éléments' : 'élément' }}</span>
          </span>
        </router-link>
        <div v-if="details.albums.length > ALBUMS_SHOWN" class="storage-more">
          <PmBtn
            variant="text"
            size="sm"
            :text="showAll ? 'Voir moins' : `Voir les ${details.albums.length} albums`"
            :append-icon="showAll ? mdiChevronUp : mdiChevronDown"
            :aria-expanded="showAll"
            @click="showAll = !showAll"
          />
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { formatStorageSize, PLAN_LIMITS } from '@/constants/plans'
import RouteName from '@/router/RouteName'
import { usersService, type StorageDetails, type StorageUsage } from '@/services/usersService'
import { usePlanStore } from '@/stores/planStore'
import {
  mdiAccountMultipleOutline,
  mdiCheck,
  mdiChevronDown,
  mdiChevronUp,
  mdiContentCopy,
  mdiCrownOutline,
  mdiDatabaseOutline,
  mdiImageMultipleOutline,
  mdiImageOutline,
  mdiLightbulbOutline,
  mdiMapMarkerOutline,
  mdiMonitorScreenshot,
  mdiRefresh,
  mdiTune,
  mdiVideoOutline
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

// Albums affichés avant « Voir les N albums ».
const ALBUMS_SHOWN = 6

const COUNTED = [
  { icon: mdiImageOutline, label: "La photo d'origine", detail: 'Le fichier que vous avez envoyé, gardé en pleine qualité. C’est lui qui prend le plus de place.' },
  { icon: mdiMonitorScreenshot, label: "La version d'affichage", detail: "Une version allégée, créée pour que vos albums s'ouvrent vite." },
  { icon: mdiTune, label: 'Les retouches', detail: "La version retouchée s'ajoute à l'originale, gardée pour pouvoir revenir en arrière." },
  { icon: mdiVideoOutline, label: 'Les vidéos', detail: "La vidéo et son image d'aperçu. Si vous la retouchez, l'originale est gardée aussi." },
  { icon: mdiContentCopy, label: 'Les copies', detail: 'Copier des photos ou dupliquer un album crée de nouveaux fichiers : ils comptent une deuxième fois.' },
  { icon: mdiAccountMultipleOutline, label: 'Vos photos dans les albums partagés', detail: 'Chacun compte les photos qu’il ajoute, même dans l’album d’un autre.' },
  { icon: mdiMapMarkerOutline, label: 'Les photos de vos adresses', detail: 'Elles sont allégées avant d’être enregistrées. Celles reprises de l’adresse d’un autre membre comptent aussi.' }
]

const NOT_COUNTED = [
  'Les photos ajoutées par les autres membres dans vos albums partagés',
  'Les miniatures créées pour les listes et les grilles',
  'Votre photo de profil et vos couvertures',
  'Les billets et réservations du planificateur'
]

const planStore = usePlanStore()

const details = ref<StorageDetails>()
const usage = ref<StorageUsage>()
const loadFailed = ref(false)
const showAll = ref(false)

const usedPct = computed(() => (usage.value ? (usage.value.usedMb / usage.value.quotaMb) * 100 : 0))
const freeMb = computed(() => (usage.value ? Math.max(0, usage.value.quotaMb - usage.value.usedMb) : 0))
const freeLabel = computed(() => {
  if (!usage.value) return ''
  const over = usage.value.usedMb - usage.value.quotaMb
  return over > 0 ? `${formatStorageSize(over)} en trop` : `${formatStorageSize(freeMb.value)} libres`
})

const kinds = computed(() => {
  if (!details.value) return []
  const { originalsMb, displayMb, videosMb } = details.value.kinds
  return [
    { label: "Photos d'origine", mb: originalsMb, color: 'rgb(var(--v-theme-pmEmerald))' },
    { label: 'Affichage et retouches', mb: displayMb, color: 'rgb(var(--v-theme-pmSky))' },
    { label: 'Vidéos', mb: videosMb, color: 'rgb(var(--v-theme-pmViolet))' },
    { label: 'Photos des adresses', mb: details.value.addressesMb, color: 'rgb(var(--v-theme-pmOrange))' }
  ].filter((kind) => kind.mb > 0)
})

const visibleAlbums = computed(() => (showAll.value ? details.value?.albums : details.value?.albums.slice(0, ALBUMS_SHOWN)) ?? [])
// Album le plus lourd = jauge pleine (la liste arrive déjà triée du plus lourd au plus léger).
const maxMb = computed(() => Math.max(details.value?.albums[0]?.usedMb ?? 0, 1))

const load = async () => {
  loadFailed.value = false
  try {
    ;[details.value, usage.value] = await Promise.all([usersService.getMeStorageAlbums(), usersService.getMeStorage()])
  } catch {
    loadFailed.value = true
  }
}

onMounted(load)
</script>

<style scoped>
.storage-hero {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
}

.storage-hero__used {
  font-size: var(--pm-text-4xl);
  font-weight: 800;
  line-height: 1;
}

.storage-hero__quota {
  font-size: var(--pm-text-lg);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.storage-hero__free {
  font-size: var(--pm-text-md);
  font-weight: 700;
  color: rgb(var(--v-theme-primaryText));
}

.storage-hero__free--low {
  color: rgb(var(--v-theme-error));
}

.storage-hero__bar {
  display: flex;
  gap: 2px;
  height: 18px;
  overflow: hidden;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

/* Largeur selon la place (flex-grow) ; un type très léger reste visible. */
.storage-hero__segment {
  flex: 0 1 0;
  min-width: 4px;
}

.storage-hero__rest {
  flex: 0 1 0;
}

.storage-hero__legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 28px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--pm-text-md);
}

.storage-hero__legend li {
  display: flex;
  align-items: center;
  gap: 8px;
}

.storage-hero__legend strong {
  white-space: nowrap;
}

.storage-hero__dot {
  flex-shrink: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

@media (max-width: 559px) {
  .storage-hero__legend {
    grid-template-columns: minmax(0, 1fr);
  }
}

.storage-intro {
  margin: 0;
  font-size: var(--pm-text-md);
  line-height: 1.5;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.1);
}

.storage-detail {
  font-size: var(--pm-text-sm);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.storage-free {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  list-style: none;
  font-size: var(--pm-text-md);
}

.storage-free li,
.storage-tip {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.storage-tip {
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  font-size: var(--pm-text-sm);
  line-height: 1.5;
}

.storage-album {
  text-decoration: none;
  transition: background 0.15s ease;
}

.storage-album:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

/* L'icône reste derrière la couverture : visible sans couverture ou si elle ne se charge pas. */
.storage-album__cover {
  position: relative;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.storage-album__cover img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.storage-album__size {
  flex-shrink: 0;
  font-size: var(--pm-text-md);
}

.storage-more {
  display: flex;
  justify-content: center;
  padding: 8px;
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
}
</style>
