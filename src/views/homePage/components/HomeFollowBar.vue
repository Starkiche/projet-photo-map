<template>
  <div class="d-flex flex-column align-center ga-4 py-4">
    <v-card variant="tonal" color="primary" rounded="lg" class="stats-card">
      <!-- Wrapper dédié : v-card insère ses propres éléments internes (v-card__loader avant le
           slot, v-card__underlay après) qui comptent comme frères dans le DOM. Les sélecteurs
           nth-child/nth-last-child ci-dessous doivent porter sur ce wrapper (exactement 4 enfants
           .stat-item, rien d'autre), sinon leur décompte est faussé par ces éléments injectés par
           Vuetify — repéré en inspectant le DOM réel : le calcul de bordure devenait incohérent. -->
      <div class="stats-inner" :class="mobile ? 'stats-inner--grid' : 'd-flex align-stretch flex-wrap justify-center'">
        <div class="stat-item">
          <v-icon :icon="mdiPanoramaVariantOutline" size="20" color="primary" />
          <BaseTypography :variant="ITypographyVariant.h4" :text="String(voyageCount)" class="stat-number" />
          <BaseTypography :variant="ITypographyVariant.caption" :text="voyageCount === 1 ? 'album' : 'albums'" class="stat-label" />
        </div>
        <v-divider v-if="!mobile" vertical class="my-2" />
        <div class="stat-item">
          <v-icon :icon="mdiSilverwareForkKnife" size="20" color="primary" />
          <BaseTypography :variant="ITypographyVariant.h4" :text="String(addressCount)" class="stat-number" />
          <BaseTypography :variant="ITypographyVariant.caption" :text="addressCount === 1 ? 'adresse' : 'adresses'" class="stat-label" />
        </div>
        <v-divider v-if="!mobile" vertical class="my-2" />
        <div class="stat-item stat-item--clickable" @click="$emit('open-followers')">
          <v-icon :icon="mdiAccountGroup" size="20" color="primary" />
          <BaseTypography :variant="ITypographyVariant.h4" :text="String(followerCount)" class="stat-number" />
          <BaseTypography :variant="ITypographyVariant.caption" :text="followerCount === 1 ? 'abonné' : 'abonnés'" class="stat-label" />
        </div>
        <v-divider v-if="!mobile" vertical class="my-2" />
        <div class="stat-item stat-item--clickable" @click="$emit('open-following')">
          <v-icon :icon="mdiAccountArrowRightOutline" size="20" color="primary" />
          <BaseTypography :variant="ITypographyVariant.h4" :text="String(followingCount)" class="stat-number" />
          <BaseTypography :variant="ITypographyVariant.caption" :text="followingCount === 1 ? 'abonnement' : 'abonnements'" class="stat-label" />
        </div>
      </div>
    </v-card>

    <div v-if="showFollowButton" class="d-flex align-center flex-wrap justify-center ga-2">
      <BaseBtnPrimary
        v-if="followStatus === 'none'"
        text="Suivre"
        variant="flat"
        :loading="isLoading"
        size="small"
        @click="$emit('toggle-follow')"
      />
      <BaseBtnPrimary
        v-else-if="followStatus === 'pending'"
        text="Demande envoyée · Annuler"
        variant="outlined"
        :loading="isLoading"
        size="small"
        @click="$emit('toggle-follow')"
      />
      <BaseBtnPrimary
        v-else
        text="Ne plus suivre"
        variant="outlined"
        :loading="isLoading"
        size="small"
        @click="$emit('toggle-follow')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { FollowStatus } from '@/services/usersService'
import { mdiAccountArrowRightOutline, mdiAccountGroup, mdiPanoramaVariantOutline, mdiSilverwareForkKnife } from '@mdi/js'
import { useDisplay } from 'vuetify'

const { mobile } = useDisplay()

defineProps<{
  voyageCount: number
  addressCount: number
  followerCount: number
  followingCount: number
  followStatus: FollowStatus
  isLoading: boolean
  showFollowButton: boolean
}>()

defineEmits<{
  'toggle-follow': []
  'open-followers': []
  'open-following': []
}>()
</script>

<style scoped>
.stats-card {
  padding: 12px 4px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 4px 28px;
  min-width: 92px;
}

.stat-item--clickable {
  cursor: pointer;
}

.stat-number {
  font-weight: 700;
  line-height: 1.1;
}

.stat-label {
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.7;
}

/* Sur mobile, les 4 stats ne tiennent pas sur une seule ligne — `flex-wrap` les répartissait alors
   en 3 puis 1, avec les `v-divider` (des éléments à part entière dans le flux flex, pas de la
   décoration liée à leur voisin) qui suivaient ce découpage 3/1 au lieu de s'aligner proprement
   entre les deux lignes réellement affichées. Grille 2×2 dédiée à la place (dividers masqués dans
   le template, remplacés par des bordures de cellule) : alignement garanti quel que soit le nombre
   d'éléments, plus besoin de deviner un point de rupture. */
.stats-inner--grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.stats-inner--grid .stat-item {
  min-width: 0;
  padding: 12px 8px;
  border-right: 1px solid rgba(var(--v-theme-primary), 0.2);
  border-bottom: 1px solid rgba(var(--v-theme-primary), 0.2);
}

/* Colonne de droite (Adresses, Abonnements) : pas de bordure droite, elle est au bord de la
   grille. Demande explicite : une bordure basse sous chaque item, y compris la dernière ligne
   (Abonnés/Abonnements) — pas d'exception "dernière ligne" ici. */
.stats-inner--grid .stat-item:nth-child(2n) {
  border-right: none;
}
</style>
