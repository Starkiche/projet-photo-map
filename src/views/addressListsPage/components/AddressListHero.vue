<template>
  <section class="list-hero">
    <!-- Bandeau du détail d'une liste d'adresses : mosaïque des photos de ses meilleures adresses,
         titre, créateur, chiffres clés (adresses, lieux, contributeurs), types, puis actions. -->
    <div class="list-hero__cover">
      <AddressListMosaic :photos="coverPhotos" />
      <div class="list-hero__shade" />
      <button v-if="list.isOwner" type="button" class="list-hero__delete" title="Supprimer la liste" @click="$emit('delete-list')">
        <v-icon :icon="mdiTrashCanOutline" size="18" />
      </button>
      <div class="list-hero__heading">
        <span class="list-hero__eyebrow">
          <v-icon :icon="list.contributionScope === 'everyone' ? mdiEarth : mdiAccountCheckOutline" size="13" />
          {{ list.contributionScope === 'everyone' ? 'Liste ouverte à tous' : 'Liste ouverte aux abonnés' }}
        </span>
        <h1 class="list-hero__title">{{ list.title }}</h1>
        <button type="button" class="list-hero__creator" @click="goToCreatorProfile()">
          <v-avatar size="26" color="primary" class="list-hero__avatar">
            <v-img v-if="list.creatorAvatarUrl" :src="list.creatorAvatarUrl" cover />
            <span v-else class="list-hero__initial">{{ creatorName.charAt(0).toUpperCase() }}</span>
          </v-avatar>
          par {{ creatorName }}
        </button>
      </div>
    </div>

    <div class="list-hero__body">
      <div class="list-hero__stats">
        <div class="list-hero__stat">
          <span class="list-hero__stat-value">{{ items.length }}</span>
          <span class="list-hero__stat-label">adresse{{ items.length > 1 ? 's' : '' }}</span>
        </div>
        <div class="list-hero__stat">
          <span class="list-hero__stat-value">{{ contributorCount }}</span>
          <span class="list-hero__stat-label">contributeur{{ contributorCount > 1 ? 's' : '' }}</span>
        </div>
        <div class="list-hero__like">
          <LikeButton target-type="list" :target-id="list.id" />
        </div>
      </div>

      <!-- Lieux des adresses (ville, sinon pays), les plus présents d'abord. -->
      <div v-if="places.length" class="list-hero__places">
        <span v-for="place in places.slice(0, MAX_PLACES)" :key="place.name" class="list-hero__place">
          <img v-if="flagOf(place.country)" :src="flagOf(place.country)" alt="" class="list-hero__flag" />
          <v-icon v-else :icon="mdiMapMarkerOutline" size="15" />
          {{ place.name }}
          <span v-if="places.length > 1" class="list-hero__place-count">{{ place.count }}</span>
        </span>
        <span v-if="places.length > MAX_PLACES" class="list-hero__place list-hero__place--more">+ {{ places.length - MAX_PLACES }}</span>
      </div>

      <AddressListTypeChips :types="typeCounts" />

      <div class="list-hero__description">
        <p v-if="list.description" class="list-hero__description-text">{{ list.description }}</p>
        <button v-else-if="list.isOwner" type="button" class="list-hero__description-add" @click="$emit('edit-description')">
          Ajouter une description
        </button>
        <v-btn
          v-if="list.isOwner && list.description"
          :icon="mdiPencilOutline"
          variant="text"
          size="x-small"
          title="Modifier la description"
          @click="$emit('edit-description')"
        />
      </div>

      <BaseBtnPrimary
        v-if="list.canContribute"
        :prepend-icon="mdiPlus"
        text="Ajouter des adresses"
        class="align-self-start"
        @click="$emit('add-addresses')"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import LikeButton from '@/components/app/social/LikeButton.vue'
import { useCountryCodes } from '@/composables/utils/useCountryCodes'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IAddressListDetail } from '@/views/addressListsPage/interfaces/IAddressList'
import type { IAddressListItem } from '@/views/addressListsPage/interfaces/IAddressListItem'
import { mdiAccountCheckOutline, mdiEarth, mdiMapMarkerOutline, mdiPencilOutline, mdiPlus, mdiTrashCanOutline } from '@mdi/js'
import { computed } from 'vue'
import AddressListMosaic from './AddressListMosaic.vue'
import AddressListTypeChips from './AddressListTypeChips.vue'

const props = defineProps<{ list: IAddressListDetail; items: IAddressListItem[] }>()
defineEmits<{ 'delete-list': []; 'add-addresses': []; 'edit-description': [] }>()

const creatorName = computed(() => props.list.creatorDisplayName || props.list.creatorUsername)

// Les adresses arrivent déjà triées par likes : la couverture montre les meilleures.
const coverPhotos = computed(() => [...new Set(props.items.map((i) => i.address.mainPicSrc).filter(Boolean))].slice(0, 4))
// Lieu = ville si renseignée, sinon pays (même règle que l'aperçu des cartes côté serveur).
const MAX_PLACES = 4
const places = computed(() => {
  const counts = new Map<string, { name: string; country: string; count: number }>()
  for (const { address } of props.items) {
    const name = address.city?.trim() || address.country
    if (!name) continue
    const entry = counts.get(name.toLowerCase())
    if (entry) entry.count++
    else counts.set(name.toLowerCase(), { name, country: address.country, count: 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)
})
const { codeOf } = useCountryCodes()
const flagOf = (country: string) => {
  const code = codeOf(country)
  return code ? `https://flagcdn.com/w40/${code.toLowerCase()}.png` : ''
}
const contributorCount = computed(() => new Set(props.items.map((i) => i.addedByUsername)).size)
const typeCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const item of props.items) for (const type of item.address.typeOfAdress ?? []) counts.set(type, (counts.get(type) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([type, count]) => ({ type, count }))
})

const goToCreatorProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.list.creatorUsername } })
}
</script>

<style scoped>
.list-hero {
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.1);
  box-shadow: var(--pm-shadow-lg);
}

.list-hero__cover {
  position: relative;
  height: 230px;
  color: rgb(var(--v-theme-pmWhite));
}

.list-hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)) 55%, rgba(var(--v-theme-pmBlack), 0) 75%);
  pointer-events: none;
}

.list-hero__delete {
  position: absolute;
  top: 12px;
  right: 12px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  backdrop-filter: blur(6px);
  color: rgb(var(--v-theme-pmWhite));
  cursor: pointer;
}

.list-hero__delete:hover {
  background: rgb(var(--v-theme-error));
}

.list-hero__heading {
  position: absolute;
  left: 20px;
  right: 20px;
  bottom: 16px;
}

.list-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  backdrop-filter: blur(6px);
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  letter-spacing: 0.04em;
}

.list-hero__title {
  margin: 8px 0 8px;
  font-size: clamp(1.4rem, 3vw, 2rem);
  font-weight: 800;
  line-height: 1.15;
  text-shadow: 0 2px 10px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
}

.list-hero__creator {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font-size: var(--pm-text-md);
  font-weight: 600;
  cursor: pointer;
}

.list-hero__avatar {
  border: 2px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
}

.list-hero__initial {
  font-size: var(--pm-text-xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

.list-hero__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 20px 20px;
}

.list-hero__stats {
  display: flex;
  align-items: center;
  gap: 22px;
}

.list-hero__stat {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}

.list-hero__stat-value {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  color: rgb(var(--v-theme-primary));
}

.list-hero__stat-label {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.list-hero__places {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.list-hero__place {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.list-hero__place--more {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.list-hero__place-count {
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.list-hero__flag {
  width: 20px;
  height: 14px;
  object-fit: cover;
  border-radius: 2px;
  box-shadow: var(--pm-ring);
}

.list-hero__like {
  margin-left: auto;
}

.list-hero__description {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.list-hero__description-text {
  flex: 1;
  margin: 0;
  font-size: var(--pm-text-md);
  line-height: 1.5;
  white-space: pre-line;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.list-hero__description-add {
  padding: 0;
  border: none;
  background: none;
  font-size: var(--pm-text-md);
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  cursor: pointer;
}

@media (max-width: 600px) {
  .list-hero__cover {
    height: 190px;
  }

  .list-hero__heading {
    left: 16px;
    right: 16px;
  }

  .list-hero__body {
    padding: 14px 16px 16px;
  }

  .list-hero__stats {
    gap: 16px;
  }
}
</style>
