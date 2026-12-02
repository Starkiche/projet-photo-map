<template>
  <router-link :to="to" class="owner-card" :class="{ 'owner-card--current': current }" :aria-current="current ? 'page' : undefined">
    <!-- Carte d'un membre dans le panneau « Adresses de la communauté » (AdressesCommunityPanel.vue) :
         photo de profil à gauche ; à droite, le nom en haut, puis @pseudo, badges, bio, centres
         d'intérêt et ses adresses. Même contenu que la carte d'Explorer (ExploreUserCard.vue), sans la
         vitrine, en ligne pour rester fine. Commentaire dans la racine : le @click du parent doit
         s'appliquer (cf. ExploreUserCard.vue). -->
    <v-avatar size="52" :color="owner.avatarUrl ? undefined : 'primary'" class="flex-shrink-0">
      <v-img v-if="owner.avatarUrl" :src="owner.avatarUrl" :alt="displayName" cover />
      <span v-else class="owner-card__initial">{{ initial }}</span>
    </v-avatar>

    <div class="owner-card__body">
      <div class="owner-card__name">{{ displayName }}</div>
      <div v-if="owner.displayName" class="owner-card__username">@{{ owner.username }}</div>

      <ProfileBadges v-if="hasBadges" :catalog="owner.badgeCatalog ?? []" :size="18" class="owner-card__badges" />

      <p v-if="owner.bio" class="owner-card__bio">{{ owner.bio }}</p>

      <div v-if="visibleInterests.length" class="owner-card__interests">
        <span v-for="interest in visibleInterests" :key="interest.value" class="owner-card__interest">
          <v-icon :icon="interest.icon" size="12" />
          {{ interest.label }}
        </span>
        <span v-if="hiddenInterestsCount" class="owner-card__interest owner-card__interest--more">+{{ hiddenInterestsCount }}</span>
      </div>

      <div class="owner-card__addresses">
        <v-icon :icon="mdiMapMarkerOutline" size="16" color="primary" class="flex-shrink-0" />
        <span class="text-truncate">{{ addressesLabel }}</span>
      </div>
    </div>
  </router-link>
</template>

<script setup lang="ts">
import ProfileBadges from '@/components/app/ProfileBadges.vue'
import { getInterestByValue, type IPhotographyInterest } from '@/constants/photographyInterests'
import type { IAdresseOwner } from '@/views/adressesPage/interfaces/IAdresseOwner'
import { mdiMapMarkerOutline } from '@mdi/js'
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

// Centres d'intérêt : 3 au plus, puis « +N » (carte fine).
const MAX_INTERESTS_SHOWN = 3

const { owner, to, current } = defineProps<{
  owner: IAdresseOwner
  to: RouteLocationRaw
  // Personne dont la page Adresses est affichée.
  current?: boolean
}>()

const displayName = computed(() => owner.displayName || owner.username)
const initial = computed(() => displayName.value.charAt(0).toUpperCase())
const hasBadges = computed(() => (owner.badgeCatalog ?? []).some((b) => b.unlocked))

const resolvedInterests = computed<IPhotographyInterest[]>(() =>
  (owner.interests ?? []).map(getInterestByValue).filter((i): i is IPhotographyInterest => i !== undefined)
)
const visibleInterests = computed(() =>
  resolvedInterests.value.length <= MAX_INTERESTS_SHOWN
    ? resolvedInterests.value
    : resolvedInterests.value.slice(0, MAX_INTERESTS_SHOWN - 1)
)
const hiddenInterestsCount = computed(() => resolvedInterests.value.length - visibleInterests.value.length)

const addressesLabel = computed(() => {
  const count = `${owner.count} adresse${owner.count > 1 ? 's' : ''}`
  return owner.topPlaces?.length ? `${count} · ${owner.topPlaces.join(', ')}` : count
})
</script>

<style scoped>
.owner-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.1);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-decoration: none;
  box-shadow: var(--pm-shadow-sm);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.owner-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--pm-shadow-md);
}

.owner-card:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.owner-card--current {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
}

.owner-card__initial {
  font-size: var(--pm-text-xl);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

.owner-card__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.owner-card__name {
  max-width: 100%;
  font-size: var(--pm-text-md);
  font-weight: 800;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.owner-card__username {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.owner-card__badges {
  margin-top: 2px;
}

.owner-card__bio {
  margin: 4px 0 0;
  font-size: var(--pm-text-sm);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.owner-card__interests {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.owner-card__interest {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.owner-card__interest--more {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.owner-card__addresses {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  margin-top: 6px;
  font-size: var(--pm-text-sm);
  font-weight: 600;
}
</style>
