<template>
  <!-- Layout mobile -->
  <div v-if="mobile" class="voyage-header-card voyage-header-card--mobile">
    <VoyageCard :card-infos="voyageInfo" />
    <div v-if="voyageInfo?.resume" class="voyage-header-info">
      <BaseTypography class="voyage-header-label" text="Résumé" :variant="ITypographyVariant.caption" />
      <div v-if="voyageInfo?.countries.length || voyageInfo?.locations.length" class="d-flex flex-wrap ga-2 mt-2">
        <v-chip v-if="voyageInfo?.countries.length" size="small" color="primary" variant="tonal" :prepend-icon="mdiEarth">
          {{ voyageInfo.countries.join(', ') }}
        </v-chip>
        <v-chip v-if="voyageInfo?.locations.length" size="small" color="primary" variant="tonal" :prepend-icon="mdiMapMarkerOutline">
          {{ voyageInfo.locations.join(', ') }}
        </v-chip>
      </div>
      <BaseTypography class="voyage-header-resume mt-3" :text="voyageInfo?.resume" :variant="ITypographyVariant.body2" />
    </div>
    <div v-if="photosWithLoc.length" class="voyage-header-map voyage-header-map--mobile">
      <PhotoMap :key="`map-consult-mobile`" :photos="photosWithLoc" :height="320" thumbnails :on-photo-click="onPhotoClick" />
      <button type="button" class="voyage-header-map-expand" aria-label="Agrandir la carte" @click="openMapModal">
        <v-icon :icon="mdiFullscreen" size="20" color="white" />
      </button>
    </div>
  </div>

  <!-- Layout desktop -->
  <div v-else class="voyage-header-card voyage-header-card--desktop">
    <div class="voyage-header-cover">
      <VoyageCard :card-infos="voyageInfo" />
    </div>

    <div class="voyage-header-info">
      <BaseTypography class="voyage-header-label" text="Résumé" :variant="ITypographyVariant.caption" />
      <div v-if="voyageInfo?.countries.length || voyageInfo?.locations.length" class="d-flex flex-wrap ga-2 mt-2">
        <v-chip v-if="voyageInfo?.countries.length" size="small" color="primary" variant="tonal" :prepend-icon="mdiEarth">
          {{ voyageInfo.countries.join(', ') }}
        </v-chip>
        <v-chip v-if="voyageInfo?.locations.length" size="small" color="primary" variant="tonal" :prepend-icon="mdiMapMarkerOutline">
          {{ voyageInfo.locations.join(', ') }}
        </v-chip>
      </div>
      <BaseTypography class="voyage-header-resume mt-3" :text="voyageInfo?.resume" :variant="ITypographyVariant.body2" />
    </div>

    <div v-if="photosWithLoc.length && !lgAndDown" class="voyage-header-map">
      <PhotoMap :key="`map-consult`" :photos="photosWithLoc" :height="340" thumbnails :on-photo-click="onPhotoClick" />
      <button type="button" class="voyage-header-map-expand" aria-label="Agrandir la carte" @click="openMapModal">
        <v-icon :icon="mdiFullscreen" size="20" color="white" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import PhotoMap from '@/components/app/PhotoMap.vue'
import ModalVoyageMap from './ModalVoyageMap.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import VoyageCard from '@/views/voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiEarth, mdiFullscreen, mdiMapMarkerOutline } from '@mdi/js'
import { computed, toRef } from 'vue'
import { useDisplay } from 'vuetify'

const { lgAndDown, mobile } = useDisplay()
const { open } = useModalStore()

interface IProps {
  photos: IPhoto[]
  voyageInfo?: IVoyage
}

const props = defineProps<IProps>()
// Clic sur une vignette de la carte (bloc carte ou carte plein écran) : la page ouvre la photo
// dans le visualiseur (VoyageConsultPage.vue, qui connaît le propriétaire de l'album).
const emit = defineEmits<{ 'open-photo': [photo: IPhoto] }>()
const onPhotoClick = (photo: IPhoto) => emit('open-photo', photo)
const voyageInfo = toRef(props, 'voyageInfo')

const photosWithLoc = computed(() => {
  if (!props.photos) {
    return []
  }
  // `!== 0` seul laissait passer une coordonnée invalide type NaN (`NaN !== 0` vaut `true`) —
  // observé sur d'anciennes photos dont l'extraction GPS avait échoué avant le correctif côté
  // backend (cf. extractExifData). Le bloc carte s'affichait alors (cette liste non vide),
  // mais sans aucun marqueur puisque PhotoMap.vue, lui, filtre déjà correctement via un test de
  // vérité (`p.latitude && p.longitude`, faux pour NaN) — d'où une carte grise vide. Même garde
  // de vérité ajoutée ici pour que les deux filtrages restent cohérents.
  return props.photos.filter((photo) => photo.latitude && photo.longitude)
})

const openMapModal = () => {
  open({ component: ModalVoyageMap, componentProps: { photos: photosWithLoc.value, onPhotoClick } })
}
</script>

<style scoped>
/* Carte "élevée" douce (ombre + coins généreux, pas de bordure dure) — remplace l'ancienne sheet
   blanche plate à bordure fine (AppLayoutActionBar.vue), qui donnait un look très "Material par
   défaut". Composant bespoke plutôt que réutiliser AppLayoutActionBar.vue : ce dernier reste
   partagé avec AdressesActionBar.vue, une page hors du périmètre de cette refonte. */
.voyage-header-card {
  background: rgb(var(--v-theme-surface));
  border-radius: 20px;
  border: 1px solid rgba(var(--v-border-color), 0.08);
  box-shadow: 0 4px 28px rgba(0, 0, 0, 0.08);
}

/* `flex-start` (pas `stretch`, le défaut) : .voyage-header-map a une hauteur fixe (340px, cf. prop
   `:height` passée à PhotoMap plus bas) — étirée à la hauteur de la colonne la plus haute (la
   couverture), elle laissait un vide blanc visible en bas de la carte, dans sa bordure arrondie
   (bug réel repéré visuellement). Aucun des trois blocs n'a de raison d'être étiré ici, contrairement
   au panneau photo+infos de ModalOpenPhoto.vue où `stretch` a un sens. */
.voyage-header-card--desktop {
  display: flex;
  align-items: flex-start;
  gap: 32px;
  padding: 28px;
}

.voyage-header-card--mobile {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

.voyage-header-cover {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex-shrink: 0;
  max-width: 300px;
}

.voyage-header-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding-top: 4px;
}

.voyage-header-label {
  color: rgb(var(--v-theme-primary));
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.voyage-header-resume {
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.85);
}

/* Même traitement que .modal-close-btn/.photo-info-panel (ModalOpenPhoto.vue/PhotoInfo.vue) :
   coins arrondis + ombre plutôt que le radius de 4px habituel de PhotoMap.vue, pour rester dans le
   même langage visuel "carte élevée" que le reste de cette carte. */
.voyage-header-map {
  position: relative;
  flex-shrink: 0;
  width: 340px;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12);
}

/* Même bouton "verre" que les modals plein écran de l'app (ModalOpenPhoto.vue...) — ouvre la carte
   en grand par-dessus tout le reste (ModalVoyageMap.vue). */
.voyage-header-map-expand {
  display: flex;
  align-items: center;
  justify-content: center;
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 500;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(20, 20, 20, 0.55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
  cursor: pointer;
  transition:
    background 0.15s ease,
    transform 0.15s ease;
}

.voyage-header-map-expand:hover {
  background: rgba(20, 20, 20, 0.75);
  transform: scale(1.05);
}

/* Plein-bleed (déborde du padding 16px de .voyage-header-card--mobile) : la carte occupe alors
   tout le bord à bord de l'écran, cohérent avec le motif déjà utilisé ailleurs dans l'app
   (ex: bande primary derrière la bio du profil). */
.voyage-header-map--mobile {
  width: calc(100% + 32px);
  margin: 0 -16px;
  border-radius: 0;
}
</style>
