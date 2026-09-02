<template>
  <div class="top-address-card" @click="$emit('click')">
    <div
      class="top-address-card__image"
      :style="adresse.mainPicSrc ? { backgroundImage: `url(${adresse.mainPicSrc})` } : {}"
      :class="{ 'top-address-card__image--empty': !adresse.mainPicSrc }"
    >
      <v-icon v-if="!adresse.mainPicSrc" :icon="typeConfig.icon" size="36" color="white" />
      <div class="top-address-card__overlay">
        <v-chip size="small" variant="flat" class="top-address-card__type-chip" :color="typeConfig.vuetifyColor">
          <v-icon :icon="typeConfig.icon" size="14" start />
          {{ adresse.typeOfAdress[0] }}
        </v-chip>
        <BaseTypography
          :text="adresse.title"
          :variant="ITypographyVariant.body1"
          text-color="white"
          class="font-weight-bold top-address-card__title"
        />
        <div v-if="locationLabel" class="d-flex align-center ga-1">
          <v-icon :icon="mdiMapMarkerOutline" size="14" color="white" class="top-address-card__pin" />
          <BaseTypography :text="locationLabel" :variant="ITypographyVariant.caption" text-color="white" class="top-address-card__location" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiMapMarkerOutline } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ adresse: IAdresse }>()
defineEmits<{ click: [] }>()

const typeConfig = computed(() => getAdresseTypeConfig(props.adresse.typeOfAdress[0]))
const locationLabel = computed(() => [props.adresse.city, props.adresse.country].filter(Boolean).join(', '))
</script>

<style scoped>
.top-address-card {
  width: 220px;
  flex-shrink: 0;
  aspect-ratio: 1;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

/* Largeur en % (plus fixe en px) : 2 cartes par ligne quelle que soit la largeur de l'écran
   mobile, au lieu d'1 seule (220px ne tenait pas à 2 sur un écran étroit). 8px = moitié du gap
   de 16px entre les cartes (cf. .top-addresses-grid), pour que 2 cartes + le gap remplissent
   exactement 100% de la ligne. Une dernière ligne incomplète (ex: 3 adresses) garde alors sa
   carte seule centrée grâce au flex-wrap + justify-content déjà en place sur le conteneur. */
@media (max-width: 600px) {
  .top-address-card {
    width: calc(50% - 8px);
  }
}

.top-address-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22);
}

.top-address-card__image {
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
  background-color: rgb(var(--v-theme-primary));
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.top-address-card__image--empty {
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)), rgba(var(--v-theme-primary), 0.6));
}

.top-address-card__overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 4px;
  padding: 10px;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0) 45%, rgba(0, 0, 0, 0.7) 100%);
}

.top-address-card__type-chip {
  align-self: flex-start;
  font-size: 0.65rem !important;
  height: 22px !important;
  text-transform: uppercase;
}

.top-address-card__title,
.top-address-card__location {
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
}

.top-address-card__title {
  line-height: 1.2 !important;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.top-address-card__location {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.top-address-card__pin {
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
}
</style>
