<template>
  <!-- « Voyages en chiffres » : 4 chiffres qui défilent à l'apparition, et le lien vers la page de
       statistiques complète (HomeStats.vue). Pays : ceux des albums du profil visibles par le
       visiteur, comme sur la page de statistiques. -->
  <section class="profile-numbers">
    <HomeSectionHeader :icon="mdiChartBar" title="Voyages en chiffres">
      <template #actions>
        <router-link :to="{ name: RouteName.PROFILE_STATS, params: { username } }" class="profile-numbers__more">
          Toutes les statistiques
          <v-icon :icon="mdiArrowRight" size="18" />
        </router-link>
      </template>
    </HomeSectionHeader>

    <div class="profile-numbers__tiles">
      <div v-for="tile in tiles" :key="tile.label" class="profile-numbers__tile" :style="{ '--tile-color': tile.color }">
        <v-icon :icon="tile.icon" size="20" class="profile-numbers__icon" />
        <strong class="profile-numbers__value"><CountUp :to="tile.value" /></strong>
        <span class="profile-numbers__label">{{ tile.label }}</span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import CountUp from '@/components/app/CountUp.vue'
import HomeSectionHeader from './HomeSectionHeader.vue'
import RouteName from '@/router/RouteName'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import {
  mdiArrowRight,
  mdiBookOpenPageVariantOutline,
  mdiChartBar,
  mdiEarth,
  mdiImageMultipleOutline,
  mdiMapMarkerOutline
} from '@mdi/js'
import { computed } from 'vue'
import { PALETTE } from '@/assets/styles/palette'

const props = defineProps<{
  username: string
  albums: IVoyage[]
  albumCount: number
  photoCount: number
  addressCount: number
}>()

const countryCount = computed(
  () =>
    new Set(
      props.albums.filter((album) => album.ownerUsername === props.username).flatMap((album) => album.countries ?? [])
    ).size
)

const plural = (count: number, one: string, many: string) => (count > 1 ? many : one)

const tiles = computed(() => [
  { icon: mdiEarth, color: PALETTE.pmMapBlue, value: countryCount.value, label: 'pays' },
  { icon: mdiBookOpenPageVariantOutline, color: PALETTE.pmEmerald, value: props.albumCount, label: plural(props.albumCount, 'album', 'albums') },
  { icon: mdiImageMultipleOutline, color: PALETTE.pmGrape, value: props.photoCount, label: plural(props.photoCount, 'photo', 'photos') },
  { icon: mdiMapMarkerOutline, color: PALETTE.pmAmber, value: props.addressCount, label: plural(props.addressCount, 'adresse', 'adresses') }
])
</script>

<style scoped>
.profile-numbers__tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.profile-numbers__tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 18px 20px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-strong);
}

/* Icône dans une pastille ronde, une couleur par chiffre (cf. --tile-color). */
.profile-numbers__icon {
  margin-bottom: 12px;
  padding: 9px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--tile-color) 14%, transparent);
  color: var(--tile-color);
  box-sizing: content-box;
}

.profile-numbers__value {
  font-size: var(--pm-text-4xl);
  font-weight: 800;
  line-height: 1;
  color: rgb(var(--v-theme-on-surface));
}

.profile-numbers__label {
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.profile-numbers__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--pm-text-md);
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
  text-decoration: none;
}

.profile-numbers__more .v-icon {
  transition: translate 0.2s ease;
}

.profile-numbers__more:hover .v-icon {
  translate: 3px 0;
}

@media (max-width: 559px) {
  .profile-numbers__tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .profile-numbers__tile {
    padding: 14px 16px;
  }

  .profile-numbers__value {
    font-size: var(--pm-text-3xl);
  }
}
</style>
