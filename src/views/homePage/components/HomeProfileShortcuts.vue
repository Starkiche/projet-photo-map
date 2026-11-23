<template>
  <!-- Profil de quelqu'un d'autre : tuiles vers ses rubriques (albums, globe, adresses,
       statistiques), chacune sur sa page avec un bandeau de retour (ProfileContextBar.vue). Sur son
       propre profil, pas de tuiles : le menu y mène déjà. -->
  <nav class="profile-shortcuts" aria-label="Rubriques du profil">
    <RouterLink v-for="tile in tiles" :key="tile.value" :to="profileSectionRoute(username, tile.value)" class="profile-shortcut">
      <span class="profile-shortcut__icon">
        <v-icon :icon="tile.icon" size="20" />
      </span>
      <span class="profile-shortcut__text">
        <span class="profile-shortcut__label">{{ tile.label }}</span>
        <span class="profile-shortcut__detail">{{ tile.detail }}</span>
      </span>
      <v-icon :icon="mdiArrowRight" size="18" class="profile-shortcut__arrow" />
    </RouterLink>
  </nav>
</template>

<script setup lang="ts">
import type { PublicProfile } from '@/services/usersService'
import { mdiArrowRight } from '@mdi/js'
import { computed } from 'vue'
import { PROFILE_SECTIONS, profileSectionRoute, type ProfileSection } from '../helpers/profileSections'

const props = defineProps<{ username: string; profile: PublicProfile }>()

const plural = (count: number, word: string) => `${count.toLocaleString('fr-FR')} ${word}${count > 1 ? 's' : ''}`

// Globe : seulement les photos géolocalisées (pas le total, qui compte aussi vidéos et photos sans
// GPS). Repli sur le compteur du badge « Photos géolocalisées » (même requête) si le champ manque.
const geoPhotoCount = computed(
  () => props.profile.geoPhotoCount ?? props.profile.badgeCatalog.find((b) => b.category === 'geoPhotos')?.count ?? 0
)

// Sous chaque rubrique, ce qu'on y trouve (compteurs du profil).
const details = computed<Record<ProfileSection, string>>(() => ({
  albums: plural(props.profile.voyageCount, 'album'),
  globe: plural(geoPhotoCount.value, 'photo'),
  adresses: plural(props.profile.addressCount, 'adresse'),
  stats: 'En chiffres'
}))

const tiles = computed(() => PROFILE_SECTIONS.map((section) => ({ ...section, detail: details.value[section.value] })))
</script>

<style scoped>
.profile-shortcuts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 24px;
}

.profile-shortcut {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 12px 10px 12px 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
  color: rgb(var(--v-theme-on-surface));
  text-decoration: none;
  transition:
    border-color 0.2s ease,
    translate 0.2s ease;
}

.profile-shortcut:hover {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
  translate: 0 -2px;
}

.profile-shortcut:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.profile-shortcut__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.profile-shortcut__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.profile-shortcut__label {
  overflow: hidden;
  font-size: var(--pm-text-md);
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.profile-shortcut__detail {
  overflow: hidden;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Flèche : indique que la tuile mène à une page ; avance un peu au survol. */
.profile-shortcut__arrow {
  flex-shrink: 0;
  color: rgb(var(--v-theme-primary));
  transition: translate 0.2s ease;
}

.profile-shortcut:hover .profile-shortcut__arrow {
  translate: 3px 0;
}

/* Tablette et téléphone : deux par ligne. */
@media (max-width: 1023px) {
  .profile-shortcuts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 559px) {
  .profile-shortcuts {
    gap: 8px;
    margin-top: 20px;
  }

  .profile-shortcut {
    gap: 10px;
    padding: 10px 8px 10px 10px;
  }

  .profile-shortcut__icon {
    width: 36px;
    height: 36px;
  }
}
</style>
