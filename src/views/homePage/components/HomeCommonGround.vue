<template>
  <!-- Profil d'un autre, sous la bio : ce que le visiteur a en commun avec lui — les comptes qu'il
       suit et qui suivent ce profil, et les pays où ils sont allés tous les deux. Rien si rien en commun. -->
  <div v-if="hasMutual || commonCountries.length" class="common-ground">
    <p v-if="hasMutual" class="common-ground__line">
      <span class="common-ground__avatars" aria-hidden="true">
        <v-avatar v-for="u in social.mutualFollowers.users" :key="u.username" size="26" color="primary" class="common-ground__avatar">
          <v-img v-if="u.avatarUrl" :src="u.avatarUrl" alt="" cover />
          <span v-else class="common-ground__initial">{{ initialOf(u) }}</span>
        </v-avatar>
      </span>
      <span>
        Suivi par
        <template v-for="(u, i) in social.mutualFollowers.users" :key="u.username">
          <RouterLink :to="{ name: RouteName.USER_PROFILE, params: { username: u.username } }" class="common-ground__name">{{
            nameOf(u)
          }}</RouterLink>
          <template v-if="i < social.mutualFollowers.users.length - 2 || (i === social.mutualFollowers.users.length - 2 && othersCount > 0)">, </template>
          <template v-else-if="i === social.mutualFollowers.users.length - 2"> et </template>
        </template>
        <template v-if="othersCount > 0"> et {{ othersCount.toLocaleString('fr-FR') }} {{ othersCount > 1 ? 'autres' : 'autre' }}</template>
        que vous suivez
      </span>
    </p>
    <p v-if="commonCountries.length" class="common-ground__line">
      <span class="common-ground__icon" aria-hidden="true">
        <v-icon :icon="mdiEarth" size="16" />
      </span>
      <span>
        {{ commonCountries.length > 1 ? `${commonCountries.length} pays en commun` : '1 pays en commun' }} :
        <strong>{{ countriesText }}</strong>
      </span>
    </p>
  </div>
</template>

<script setup lang="ts">
import RouteName from '@/router/RouteName'
import type { FollowSummary, ProfileOverview } from '@/services/usersService'
import { mdiEarth } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ social: NonNullable<ProfileOverview['social']> }>()

const SHOWN_COUNTRIES = 3

const hasMutual = computed(() => props.social.mutualFollowers.users.length > 0)
const othersCount = computed(() => props.social.mutualFollowers.count - props.social.mutualFollowers.users.length)
const commonCountries = computed(() => props.social.commonCountries)

// « Japon, Italie, Pérou et 2 autres ».
const countriesText = computed(() => {
  const shown = commonCountries.value.slice(0, SHOWN_COUNTRIES)
  const rest = commonCountries.value.length - shown.length
  if (rest > 0) return `${shown.join(', ')} et ${rest} ${rest > 1 ? 'autres' : 'autre'}`
  if (shown.length > 1) return `${shown.slice(0, -1).join(', ')} et ${shown[shown.length - 1]}`
  return shown[0] ?? ''
})

const nameOf = (u: FollowSummary) => u.displayName || u.username
const initialOf = (u: FollowSummary) => nameOf(u).charAt(0).toUpperCase()
</script>

<style scoped>
.common-ground {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.common-ground__line {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.common-ground__avatars {
  display: inline-flex;
  flex-shrink: 0;
}

.common-ground__avatar {
  border: 2px solid rgb(var(--v-theme-mainBg));
}

.common-ground__avatar + .common-ground__avatar {
  margin-left: -9px;
}

.common-ground__initial {
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
  font-weight: 800;
}

.common-ground__name {
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
  text-decoration: none;
}

.common-ground__name:hover {
  text-decoration: underline;
}

.common-ground__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

@media (max-width: 559px) {
  .common-ground {
    align-items: center;
  }

  .common-ground__line {
    text-align: left;
  }
}
</style>
