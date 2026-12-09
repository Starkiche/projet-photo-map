<template>
  <router-link :to="to" class="owner-card" :class="{ 'owner-card--current': current }" :aria-current="current ? 'page' : undefined">
    <!-- Carte d'un membre dans le panneau « Adresses de la communauté » (AdressesCommunityPanel.vue) :
         photo de profil à gauche ; à droite, le nom, @pseudo et ses adresses — rien d'autre, pour
         rester fine. Commentaire dans la racine : le @click du parent doit s'appliquer
         (cf. ExploreUserCard.vue). -->
    <v-avatar size="52" :color="owner.avatarUrl ? undefined : 'primary'" class="flex-shrink-0">
      <v-img v-if="owner.avatarUrl" :src="owner.avatarUrl" :alt="displayName" cover />
      <span v-else class="owner-card__initial">{{ initial }}</span>
    </v-avatar>

    <div class="owner-card__body">
      <div class="owner-card__name">{{ displayName }}</div>
      <div v-if="owner.displayName" class="owner-card__username">@{{ owner.username }}</div>

      <div class="owner-card__addresses">
        <v-icon :icon="mdiMapMarkerOutline" size="16" color="primaryText" class="flex-shrink-0" />
        <span class="text-truncate">{{ addressesLabel }}</span>
      </div>
    </div>
  </router-link>
</template>

<script setup lang="ts">
import type { IAdresseOwner } from '@/views/adressesPage/interfaces/IAdresseOwner'
import { mdiMapMarkerOutline } from '@mdi/js'
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

const { owner, to, current } = defineProps<{
  owner: IAdresseOwner
  to: RouteLocationRaw
  // Personne dont la page Adresses est affichée.
  current?: boolean
}>()

const displayName = computed(() => owner.displayName || owner.username)
const initial = computed(() => displayName.value.charAt(0).toUpperCase())

const addressesLabel = computed(() => {
  const count = `${owner.count} adresse${owner.count > 1 ? 's' : ''}`
  return owner.topPlaces?.length ? `${count} · ${owner.topPlaces.join(', ')}` : count
})
</script>

<style scoped>
.owner-card {
  display: flex;
  align-items: center;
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

.owner-card__addresses {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  margin-top: 4px;
  font-size: var(--pm-text-sm);
  font-weight: 600;
}
</style>
