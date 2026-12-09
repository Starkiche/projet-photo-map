<template>
  <article class="list-card" role="link" tabindex="0" @click="goToDetail()" @keydown.enter="goToDetail()">
    <!-- Carte d'une liste d'adresses (Explorer › Listes) : mosaïque des photos de ses meilleures
         adresses avec le titre posé dessus, lieux (drapeau), répartition par type et contributeurs.
         Aperçu calculé par le serveur (routes/addressLists.ts, buildListPreview). -->
    <div class="list-card__cover">
      <AddressListMosaic :photos="preview.coverPhotos" />
      <div class="list-card__shade" />
      <span class="list-card__count">
        <v-icon :icon="mdiMapMarkerOutline" size="14" />
        {{ list.itemCount }} adresse{{ list.itemCount > 1 ? 's' : '' }}
      </span>
      <span v-if="list.contributionScope === 'followers'" class="list-card__scope" title="Seuls les abonnés de son créateur peuvent y ajouter des adresses">
        <v-icon :icon="mdiAccountCheckOutline" size="14" />
        Abonnés
      </span>
      <h3 class="list-card__title">{{ list.title }}</h3>
    </div>

    <div class="list-card__body">
      <div v-if="preview.places.length" class="list-card__places">
        <span v-for="place in preview.places" :key="place.name" class="list-card__place">
          <img v-if="flagOf(place.country)" :src="flagOf(place.country)" alt="" class="list-card__flag" />
          {{ place.name }}
        </span>
      </div>
      <p v-if="list.description" class="list-card__description">{{ list.description }}</p>
      <AddressListTypeChips :types="preview.typeCounts" />

      <div class="list-card__footer">
        <button type="button" class="list-card__people" @click.stop="goToProfile()">
          <span class="list-card__avatars">
            <v-avatar v-for="person in people" :key="person.username" size="26" color="primary" class="list-card__avatar">
              <v-img alt="" v-if="person.avatarUrl" :src="person.avatarUrl" cover />
              <span v-else class="list-card__initial">{{ initialOf(person) }}</span>
            </v-avatar>
          </span>
          <span class="list-card__people-text">
            <span class="list-card__creator">{{ creatorName }}</span>
            <span v-if="otherContributors > 0" class="list-card__others">
              + {{ otherContributors }} contributeur{{ otherContributors > 1 ? 's' : '' }}
            </span>
          </span>
        </button>
        <div @click.stop>
          <LikeButton target-type="list" :target-id="list.id" />
        </div>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import LikeButton from '@/components/app/social/LikeButton.vue'
import { useCountryCodes } from '@/composables/utils/useCountryCodes'
import router from '@/router'
import RouteName from '@/router/RouteName'
import AddressListMosaic from '@/views/addressListsPage/components/AddressListMosaic.vue'
import AddressListTypeChips from '@/views/addressListsPage/components/AddressListTypeChips.vue'
import { EMPTY_LIST_PREVIEW, type IAddressList } from '@/views/addressListsPage/interfaces/IAddressList'
import { mdiAccountCheckOutline, mdiMapMarkerOutline } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ list: IAddressList }>()
const { codeOf } = useCountryCodes()

const preview = computed(() => props.list.preview ?? EMPTY_LIST_PREVIEW)
const creatorName = computed(() => props.list.creatorDisplayName || props.list.creatorUsername)

// Créateur d'abord, puis les autres contributeurs (3 avatars au plus).
const people = computed(() => {
  const creator = { username: props.list.creatorUsername, displayName: props.list.creatorDisplayName, avatarUrl: props.list.creatorAvatarUrl }
  return [creator, ...preview.value.contributors.filter((c) => c.username !== creator.username)].slice(0, 3)
})
const otherContributors = computed(() => {
  const creatorContributes = preview.value.contributors.some((c) => c.username === props.list.creatorUsername)
  return Math.max(0, preview.value.contributorCount - (creatorContributes ? 1 : 0))
})

const initialOf = (person: { username: string; displayName?: string }) => (person.displayName || person.username).charAt(0).toUpperCase()
const flagOf = (country: string) => {
  const code = codeOf(country)
  return code ? `https://flagcdn.com/w40/${code.toLowerCase()}.png` : ''
}

const goToDetail = () => {
  router.push({ name: RouteName.ADDRESS_LIST_DETAIL, params: { id: props.list.id } })
}

const goToProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.list.creatorUsername } })
}
</script>

<style scoped>
.list-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.1);
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.list-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--pm-shadow-lg);
}

.list-card:hover .list-card__cover :deep(img) {
  transform: scale(1.04);
}

.list-card__cover {
  position: relative;
  height: 170px;
  color: rgb(var(--v-theme-pmWhite));
}

.list-card__cover :deep(img) {
  transition: transform 0.4s ease;
}

.list-card__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)) 50%, rgba(var(--v-theme-pmBlack), 0) 70%);
  pointer-events: none;
}

.list-card__count,
.list-card__scope {
  position: absolute;
  top: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 800;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  backdrop-filter: blur(6px);
}

.list-card__count {
  right: 10px;
}

.list-card__scope {
  left: 10px;
}

.list-card__title {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 10px;
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.2;
  text-shadow: 0 1px 6px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.list-card__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
  padding: 12px 14px 12px;
}

.list-card__places {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.list-card__place {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.list-card__flag {
  width: 18px;
  height: 13px;
  object-fit: cover;
  border-radius: 2px;
  box-shadow: var(--pm-ring);
}

.list-card__description {
  margin: 0;
  font-size: var(--pm-text-sm);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.list-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
}

.list-card__people {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  cursor: pointer;
  text-align: left;
}

.list-card__avatars {
  display: flex;
  flex-shrink: 0;
}

.list-card__avatar {
  border: 2px solid rgb(var(--v-theme-surface));
}

.list-card__avatar + .list-card__avatar {
  margin-left: -9px;
}

.list-card__initial {
  font-size: var(--pm-text-xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

.list-card__people-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}

.list-card__creator {
  font-size: var(--pm-text-sm);
  font-weight: 700;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.list-card__others {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
