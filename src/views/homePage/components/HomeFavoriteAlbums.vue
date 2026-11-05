<template>
  <!-- Albums préférés du profil (3 au plus, choisis par le propriétaire) : grandes cartes avec la
       couverture. Visiteur : section masquée sans album préféré visible. Propriétaire : cases « + »
       pour les emplacements libres et bouton Modifier (ModalPickFavoriteAlbums). -->
  <section v-if="isOwnProfile || favorites.length" class="favorite-albums">
    <HomeSectionHeader
      :icon="mdiBookmarkMultipleOutline"
      title="Albums préférés"
      :subtitle="isOwnProfile && !favorites.length ? 'Épinglez vos plus beaux albums en haut de votre profil' : undefined"
    >
      <template v-if="isOwnProfile && ownAlbums.length" #actions>
        <!-- Mobile : icône seule, sur la ligne du titre. -->
        <PmIconBtn v-if="mobile" :icon="mdiPencilOutline" label="Modifier" tone="primary" @click="openPicker()" />
        <PmBtn variant="outline" size="sm" v-else text="Modifier" :icon="mdiPencilOutline" @click="openPicker()" />
      </template>
    </HomeSectionHeader>

    <div v-if="!loaded" class="favorite-albums__grid">
      <SkeletonBlock v-for="n in MAX_FAVORITE_ALBUMS" :key="n" aspect-ratio="4 / 3" radius="18px" />
    </div>

    <div v-else class="favorite-albums__grid">
      <router-link
        v-for="album in favorites"
        :key="album.id"
        :to="{ name: RouteName.VOYAGE_CONSULT, params: { folder: album.folder } }"
        class="favorite-album"
      >
        <span class="favorite-album__cover">
          <img :src="album.coverThumb || album.picture" :alt="album.title" loading="lazy" />
          <span v-if="album.photoCount" class="favorite-album__count">
            <v-icon :icon="mdiImageMultipleOutline" size="14" />
            {{ album.photoCount }}
          </span>
        </span>
        <span class="favorite-album__title">{{ album.title }}</span>
        <span v-if="metaOf(album)" class="favorite-album__meta">{{ metaOf(album) }}</span>
      </router-link>

      <!-- Emplacements libres (propriétaire uniquement) : ouvre le choix parmi ses albums, ou la
           création d'un album s'il n'en a pas encore. -->
      <template v-if="isOwnProfile">
        <button
          v-for="slot in emptySlots"
          :key="`empty-${slot}`"
          type="button"
          class="favorite-album favorite-album--empty"
          :aria-label="ownAlbums.length ? 'Ajouter un album préféré' : 'Créer un album'"
          @click="ownAlbums.length ? openPicker() : createAlbum()"
        >
          <span class="favorite-album__cover favorite-album__cover--empty">
            <v-icon :icon="mdiPlus" size="32" />
            <span>{{ ownAlbums.length ? 'Choisir un album' : 'Créer un album' }}</span>
          </span>
        </button>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import { parsePhotoDateFlexible } from '@/helpers/Date.helper'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import {
  mdiBookmarkMultipleOutline,
  mdiImageMultipleOutline,
  mdiPencilOutline,
  mdiPlus
} from '@mdi/js'
import { computed } from 'vue'
import { favoriteAlbumsOf, MAX_FAVORITE_ALBUMS } from '../helpers/favoriteAlbums'
import HomeSectionHeader from './HomeSectionHeader.vue'
import { useDisplay } from 'vuetify'
import ModalPickFavoriteAlbums from './ModalPickFavoriteAlbums.vue'

const props = defineProps<{ username: string; isOwnProfile: boolean; albums: IVoyage[]; loaded: boolean }>()
const emit = defineEmits<{ saved: [ids: number[]] }>()

const modalStore = useModalStore()
const { mobile } = useDisplay()

const favorites = computed(() => favoriteAlbumsOf(props.albums, props.username))
const ownAlbums = computed(() => props.albums.filter((album) => album.ownerUsername === props.username))
const emptySlots = computed(() => Math.max(0, MAX_FAVORITE_ALBUMS - favorites.value.length))

// « mai 2024 · Portugal, Espagne »
const metaOf = (album: IVoyage) => {
  const date = parsePhotoDateFlexible(album.startDate)
  const when = date?.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  const where = album.countries?.filter(Boolean).slice(0, 2).join(', ')
  return [when, where].filter(Boolean).join(' · ')
}

const openPicker = () => {
  modalStore.open({
    component: ModalPickFavoriteAlbums,
    componentProps: {
      albums: ownAlbums.value,
      initialIds: favorites.value.map((album) => album.id),
      onSaved: (ids: number[]) => emit('saved', ids)
    }
  })
}

const createAlbum = () => {
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}
</script>

<style scoped>
.favorite-albums__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.favorite-album {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  color: inherit;
  text-align: left;
  text-decoration: none;
}

.favorite-album__cover {
  position: relative;
  display: block;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  margin-bottom: 6px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  box-shadow: var(--pm-shadow-lg);
}

.favorite-album__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: scale 0.4s ease;
}

.favorite-album:hover .favorite-album__cover img {
  scale: 1.05;
}

.favorite-album__count {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  backdrop-filter: blur(4px);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

.favorite-album__title {
  overflow: hidden;
  font-size: var(--pm-text-lg);
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.favorite-album__meta {
  overflow: hidden;
  font-size: var(--pm-text-md);
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Case libre du propriétaire : un seul cadre en pointillés, léger (bouton sans habillage). */
.favorite-album--empty {
  padding: 0;
  border: 0;
  background: none;
  box-shadow: none;
}

.favorite-album__cover--empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 2px dashed rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  background: transparent;
  box-shadow: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
  font-size: var(--pm-text-md);
  font-weight: 700;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    background 0.2s ease;
}

.favorite-album--empty:hover .favorite-album__cover--empty {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  color: rgb(var(--v-theme-primary));
}

/* Mobile : les 3 albums restent côte à côte en vignettes carrées ; titre seul (la ligne date/pays
   serait tronquée à rien), badge et case libre allégés. */
@media (max-width: 600px) {
  .favorite-albums__grid {
    gap: 10px;
  }

  .favorite-albums__grid > .skeleton-block {
    aspect-ratio: 1 !important;
    border-radius: var(--pm-radius-lg) !important;
  }

  .favorite-album {
    gap: 0;
  }

  .favorite-album__cover {
    aspect-ratio: 1;
    border-radius: var(--pm-radius-lg);
    box-shadow: var(--pm-shadow-strong);
  }

  .favorite-album__count {
    right: 6px;
    bottom: 6px;
    gap: 2px;
    padding: 1px 6px;
    font-size: var(--pm-text-2xs);
  }

  .favorite-album__count :deep(.v-icon) {
    font-size: var(--pm-text-xs);
    width: 12px;
    height: 12px;
  }

  .favorite-album__title {
    font-size: var(--pm-text-md);
    font-weight: 700;
  }

  .favorite-album__meta {
    display: none;
  }

  .favorite-album__cover--empty span {
    display: none;
  }
}
</style>
