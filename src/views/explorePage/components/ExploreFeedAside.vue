<template>
  <!-- Colonne de droite du fil d'actualité (PC, collée en défilant) : le défi du jour, des voyageurs
       à suivre et les listes d'adresses les plus aimées. -->
  <aside class="feed-aside">
    <!-- Défi du jour -->
    <router-link :to="{ name: RouteName.CHALLENGES }" class="feed-aside__challenge">
      <img :src="challengeImage" alt="" />
      <span class="feed-aside__challenge-text">
        <span class="feed-aside__challenge-eyebrow">
          Défi du jour
          <span v-if="showNewBadge" class="feed-aside__new">NEW</span>
        </span>
        <span class="feed-aside__challenge-title">5 photos à retrouver sur la carte</span>
        <span class="feed-aside__challenge-cta">
          {{ showNewBadge ? 'Jouer' : 'Voir le classement' }}
          <v-icon :icon="mdiArrowRight" size="14" />
        </span>
      </span>
    </router-link>

    <!-- Voyageurs à suivre -->
    <section v-if="suggestions.length" class="feed-aside__block">
      <h3 class="feed-aside__title">Voyageurs à suivre</h3>
      <div v-for="user in suggestions" :key="user.username" class="feed-aside__user">
        <router-link :to="{ name: RouteName.USER_PROFILE, params: { username: user.username } }" class="feed-aside__user-link">
          <v-avatar size="36" :color="user.avatarUrl ? undefined : 'primary'">
            <v-img alt="" v-if="user.avatarUrl" :src="user.avatarUrl" cover />
            <span v-else class="pm-text-xs font-weight-bold text-white">{{ initialOf(user) }}</span>
          </v-avatar>
          <span class="feed-aside__user-text">
            <span class="feed-aside__user-name">{{ user.displayName || user.username }}</span>
            <span class="feed-aside__user-handle">@{{ user.username }}</span>
          </span>
        </router-link>
        <button
          type="button"
          class="feed-aside__follow"
          :class="{ 'feed-aside__follow--done': followStatus[user.username] && followStatus[user.username] !== 'none' }"
          :disabled="!!followStatus[user.username] && followStatus[user.username] !== 'none'"
          @click="follow(user.username)"
        >
          {{ followLabel(user.username) }}
        </button>
      </div>
      <router-link :to="{ name: RouteName.EXPLORE, query: { tab: 'users' } }" class="feed-aside__more">Voir tous les voyageurs</router-link>
    </section>

    <!-- Listes du moment -->
    <section v-if="lists.length" class="feed-aside__block">
      <h3 class="feed-aside__title">Listes du moment</h3>
      <router-link
        v-for="list in lists"
        :key="list.id"
        :to="{ name: RouteName.ADDRESS_LIST_DETAIL, params: { id: list.id } }"
        class="feed-aside__list"
      >
        <span class="feed-aside__list-thumb">
          <img v-if="list.preview?.coverPhotos[0]" :src="list.preview.coverPhotos[0]" alt="" />
          <v-icon v-else :icon="mdiMapMarkerMultipleOutline" size="20" />
        </span>
        <span class="feed-aside__list-text">
          <span class="feed-aside__list-title">{{ list.title }}</span>
          <span class="feed-aside__list-meta">
            {{ list.itemCount }} adresse{{ list.itemCount > 1 ? 's' : '' }} · <v-icon :icon="mdiHeart" size="12" /> {{ list.likeCount }}
          </span>
        </span>
      </router-link>
      <router-link :to="{ name: RouteName.EXPLORE, query: { tab: 'addressLists' } }" class="feed-aside__more">Toutes les listes</router-link>
    </section>
  </aside>
</template>

<script setup lang="ts">
import challengeImage from '@/assets/images/story/06-fin.webp'
import { useChallengeNewBadge } from '@/composables/challenge/useChallengeNewBadge'
import RouteName from '@/router/RouteName'
import { addressListsService } from '@/services/addressListsService'
import { usersService, type FollowStatus, type UserSummary } from '@/services/usersService'
import type { IAddressList } from '@/views/addressListsPage/interfaces/IAddressList'
import { mdiArrowRight, mdiHeart, mdiMapMarkerMultipleOutline } from '@mdi/js'
import { onMounted, reactive, ref } from 'vue'

const { showNewBadge } = useChallengeNewBadge()
const suggestions = ref<UserSummary[]>([])
const lists = ref<IAddressList[]>([])
const followStatus = reactive<Record<string, FollowStatus>>({})

onMounted(async () => {
  // Erreurs ignorées : la colonne est un bonus, le fil reste utilisable sans elle.
  const [users, popular] = await Promise.allSettled([
    usersService.search({ suggest: true, limit: 4 }),
    addressListsService.browse({ sort: 'likes', limit: 3 })
  ])
  if (users.status === 'fulfilled') suggestions.value = users.value.users
  if (popular.status === 'fulfilled') lists.value = popular.value.items
})

const initialOf = (user: UserSummary) => (user.displayName || user.username).charAt(0).toUpperCase()
const followLabel = (username: string) =>
  followStatus[username] === 'following' ? 'Suivi' : followStatus[username] === 'pending' ? 'Demandé' : 'Suivre'

const follow = async (username: string) => {
  try {
    followStatus[username] = (await usersService.follow(username)).status
  } catch {
    followStatus[username] = 'none'
  }
}
</script>

<style scoped>
.feed-aside {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Défi du jour : photo en fond, texte blanc. */
.feed-aside__challenge {
  position: relative;
  display: block;
  overflow: hidden;
  min-height: 150px;
  border-radius: var(--pm-radius-xl);
  color: rgb(var(--v-theme-pmWhite));
  text-decoration: none;
  isolation: isolate;
}

.feed-aside__challenge img {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s ease;
}

.feed-aside__challenge::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(0deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-90)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) 70%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)) 100%);
}

.feed-aside__challenge:hover img {
  transform: scale(1.05);
}

.feed-aside__challenge-text {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 4px;
  min-height: 150px;
  padding: 16px;
}

.feed-aside__challenge-eyebrow {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.feed-aside__new {
  padding: 1px 6px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmViolet));
  font-size: 0.6rem;
  letter-spacing: 0.04em;
}

.feed-aside__challenge-title {
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-xl);
  font-weight: 700;
  line-height: 1.2;
}

.feed-aside__challenge-cta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: var(--pm-text-sm);
  font-weight: 800;
}

/* Blocs : voyageurs, listes. */
.feed-aside__block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border: 1px solid rgba(var(--v-border-color), 0.12);
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
}

.feed-aside__title {
  margin: 0 0 2px;
  font-size: var(--pm-text-lg) !important;
  font-weight: 800;
}

.feed-aside__user {
  display: flex;
  align-items: center;
  gap: 8px;
}

.feed-aside__user-link,
.feed-aside__list {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.feed-aside__user-text,
.feed-aside__list-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.feed-aside__user-name,
.feed-aside__list-title {
  overflow: hidden;
  font-size: var(--pm-text-md);
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.feed-aside__user-link:hover .feed-aside__user-name,
.feed-aside__list:hover .feed-aside__list-title {
  color: rgb(var(--v-theme-primaryText));
}

.feed-aside__user-handle,
.feed-aside__list-meta {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.feed-aside__follow {
  flex-shrink: 0;
  padding: 5px 12px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  cursor: pointer;
}

.feed-aside__follow--done {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  cursor: default;
}

.feed-aside__list-thumb {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 44px;
  height: 44px;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.feed-aside__list-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.feed-aside__more {
  align-self: flex-start;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  color: rgb(var(--v-theme-primaryText));
  text-decoration: none;
}
</style>
