<template>
  <!-- Profil de quelqu'un d'autre : une carte par rubrique (albums, globe, adresses, statistiques),
       chacune avec un aperçu de ce qu'on y trouve — ses dernières couvertures, une petite carte de
       ses photos, ses types d'adresses, un chiffre marquant. Chaque rubrique est sur sa page, avec un
       bandeau de retour (ProfileContextBar.vue). Sur son propre profil, pas de cartes : le menu y mène.
       Téléphone : une rangée qu'on fait défiler au doigt ; PC : une grille. -->
  <nav class="profile-shortcuts" aria-label="Rubriques du profil">
    <RouterLink v-for="tile in tiles" :key="tile.value" :to="profileSectionRoute(username, tile.value)" class="profile-shortcut">
      <span class="profile-shortcut__preview" aria-hidden="true">
        <SkeletonBlock v-if="!overview && loading" width="100%" height="100%" radius="0" />
        <v-icon v-else-if="!overview" :icon="tile.icon" size="40" class="preview-empty" />

        <!-- Albums : les trois dernières couvertures en éventail. -->
        <template v-else-if="tile.value === 'albums'">
          <span v-if="albumCovers.length" class="preview-covers">
            <span
              v-for="(cover, i) in albumCovers"
              :key="cover"
              class="preview-covers__item"
              :style="{ '--i': i - (albumCovers.length - 1) / 2, zIndex: albumCovers.length - Math.abs(i - (albumCovers.length - 1) / 2) * 2 }"
            >
              <img :src="cover" alt="" loading="lazy" />
            </span>
          </span>
          <v-icon v-else :icon="tile.icon" size="40" class="preview-empty" />
        </template>

        <!-- Globe : ses photos sur une carte. -->
        <ProfileMiniMap v-else-if="tile.value === 'globe'" :points="overview.geoPoints" />

        <!-- Adresses : ses types d'adresses les plus fréquents. -->
        <template v-else-if="tile.value === 'adresses'">
          <span v-if="addressTypes.length" class="preview-types">
            <span v-for="t in addressTypes" :key="t.type" class="preview-types__item" :title="t.type">
              <span class="preview-types__icon" :style="{ background: t.color }">
                <v-icon :icon="t.icon" size="16" color="pmWhite" />
              </span>
              {{ t.count }}
            </span>
          </span>
          <v-icon v-else :icon="tile.icon" size="40" class="preview-empty" />
        </template>

        <!-- Statistiques : un chiffre marquant. -->
        <template v-else-if="tile.value === 'stats'">
          <span v-if="headline" class="preview-headline">
            <span class="preview-headline__value">{{ headline.value }}</span>
            <span class="preview-headline__label">{{ headline.label }}</span>
          </span>
          <v-icon v-else :icon="tile.icon" size="40" class="preview-empty" />
        </template>
      </span>

      <span class="profile-shortcut__footer">
        <span class="profile-shortcut__icon">
          <v-icon :icon="tile.icon" size="18" />
        </span>
        <span class="profile-shortcut__text">
          <span class="profile-shortcut__label">{{ tile.label }}</span>
          <span class="profile-shortcut__detail">{{ tile.detail }}</span>
        </span>
        <v-icon :icon="mdiArrowRight" size="18" class="profile-shortcut__arrow" />
      </span>
    </RouterLink>
  </nav>
</template>

<script setup lang="ts">
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import type { ProfileOverview, PublicProfile } from '@/services/usersService'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import { mdiArrowRight } from '@mdi/js'
import { computed } from 'vue'
import { PROFILE_SECTIONS, profileSectionRoute, type ProfileSection } from '../helpers/profileSections'
import ProfileMiniMap from './ProfileMiniMap.vue'

// `overview` : null pendant le chargement (`loading` : aperçus en attente) ou si le serveur ne répond
// pas (icône de la rubrique à la place de l'aperçu).
const props = defineProps<{ username: string; profile: PublicProfile; overview: ProfileOverview | null; loading?: boolean }>()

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

const albumCovers = computed(() =>
  (props.overview?.recentAlbums ?? [])
    .map((a) => a.cover)
    .filter((c): c is string => !!c)
    .slice(0, 3)
)

const addressTypes = computed(() =>
  (props.overview?.addressTypes ?? []).slice(0, 4).map((t) => {
    const config = getAdresseTypeConfig(t.type as IAdresseType)
    return { ...t, icon: config.icon, color: config.hexColor }
  })
)

// Chiffre de la carte « Statistiques » : son année record, sinon son nombre de pays.
const headline = computed(() => {
  const overview = props.overview
  if (!overview) return null
  if (overview.mostActiveYear && overview.mostActiveYear.photoCount >= 5) {
    return { value: String(overview.mostActiveYear.year), label: `Année record · ${plural(overview.mostActiveYear.photoCount, 'photo')}` }
  }
  if (overview.countries.length) return { value: String(overview.countries.length), label: 'pays visités' }
  return null
})
</script>

<style scoped>
.profile-shortcuts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 24px;
}

.profile-shortcut {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
  color: rgb(var(--v-theme-on-surface));
  text-decoration: none;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    translate 0.2s ease;
}

.profile-shortcut:hover {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
  box-shadow: var(--pm-shadow-md);
  translate: 0 -3px;
}

.profile-shortcut:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.profile-shortcut:active {
  translate: 0 0;
}

/* Aperçu : bande du haut. */
.profile-shortcut__preview {
  position: relative;
  display: grid;
  place-items: center;
  height: 118px;
  overflow: hidden;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.preview-empty {
  color: rgba(var(--v-theme-primaryText), var(--pm-alpha-50));
}

/* Couvertures en éventail ; elles s'écartent au survol. */
.preview-covers {
  position: relative;
  width: 100%;
  height: 100%;
}

.preview-covers__item {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 74px;
  height: 92px;
  overflow: hidden;
  border: 3px solid rgb(var(--v-theme-surface));
  border-radius: var(--pm-radius-sm);
  box-shadow: var(--pm-shadow-md);
  transform: translate(calc(-50% + var(--i) * 46px), -50%) rotate(calc(var(--i) * 8deg));
  transition: transform 0.3s ease;
}

.profile-shortcut:hover .preview-covers__item {
  transform: translate(calc(-50% + var(--i) * 58px), -54%) rotate(calc(var(--i) * 11deg));
}

.preview-covers__item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Types d'adresses : pastilles colorées et nombres. */
.preview-types {
  display: grid;
  grid-template-columns: repeat(2, auto);
  gap: 8px 16px;
}

.preview-types__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.preview-types__icon {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  box-shadow: var(--pm-shadow-sm);
}

/* Chiffre marquant. */
.preview-headline {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 12px;
  text-align: center;
}

.preview-headline__value {
  font-size: var(--pm-text-4xl);
  font-weight: 800;
  line-height: 1.05;
  color: rgb(var(--v-theme-primaryText));
}

.preview-headline__label {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.profile-shortcut__footer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 12px;
}

.profile-shortcut__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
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

/* Flèche : indique que la carte mène à une page ; avance un peu au survol. */
.profile-shortcut__arrow {
  flex-shrink: 0;
  color: rgb(var(--v-theme-primaryText));
  transition: translate 0.2s ease;
}

.profile-shortcut:hover .profile-shortcut__arrow {
  translate: 3px 0;
}

/* Tablette : deux par ligne. */
@media (max-width: 1023px) {
  .profile-shortcuts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* Téléphone : une rangée qui défile au doigt, une carte et demie visible (on devine la suite), qui
   déborde jusqu'aux bords de l'écran. */
@media (max-width: 559px) {
  .profile-shortcuts {
    display: flex;
    gap: 10px;
    margin: 20px -16px 0;
    padding: 4px 16px 8px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 16px;
    scrollbar-width: none;
  }

  .profile-shortcuts::-webkit-scrollbar {
    display: none;
  }

  .profile-shortcut {
    flex: 0 0 68%;
    scroll-snap-align: start;
  }

  .profile-shortcut__preview {
    height: 128px;
  }
}
</style>
