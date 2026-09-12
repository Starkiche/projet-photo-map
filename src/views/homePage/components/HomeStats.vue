<template>
  <div class="px-5 pb-10">
    <HomeSectionHeader v-if="!hideHeader" :icon="mdiChartBox" title="Statistiques" />

    <div class="d-flex align-center justify-center ga-2 mt-8 mb-4">
      <v-icon :icon="mdiBookOpenVariant" color="primary" size="28" />
      <BaseTypography text="Statistiques des albums" :variant="ITypographyVariant.h3" class="text-black300 font-weight-bold" />
    </div>

    <div v-if="isLoading" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <EmptyState
      v-else-if="isEmpty"
      :icon="mdiChartBoxOutline"
      title="Pas encore de statistiques"
      :subtitle="
        isOwnProfile
          ? 'Ajoutez des albums, des photos ou des adresses pour voir vos statistiques apparaître ici.'
          : 'Pas encore assez de contenu visible pour générer des statistiques.'
      "
    />

    <div v-else-if="stats" class="px-3">
      <div class="stats-cards-grid">
        <!-- Top pays -->
        <v-card v-if="stats.topCountries.length" variant="outlined" rounded="lg" class="pa-4">
          <BaseTypography
            text="Pays les plus photographiés"
            :variant="ITypographyVariant.body1"
            class="font-weight-semiBold mb-3"
          />
          <div v-for="c in stats.topCountries" :key="c.name" class="mb-3">
            <div class="d-flex align-center justify-space-between mb-1">
              <div class="d-flex align-center ga-2">
                <img v-if="flagFor(c.name)" :src="flagFor(c.name)" width="20" height="15" class="rounded-sm" alt="" />
                <BaseTypography :text="c.name" :variant="ITypographyVariant.body2" />
              </div>
              <BaseTypography
                :text="`${c.photoCount} photo${c.photoCount > 1 ? 's' : ''}`"
                :variant="ITypographyVariant.caption"
                class="text-medium-emphasis"
              />
            </div>
            <BaseProgressLinear :progression="String(countryBarPct(c.photoCount))" color="primary" height="6" />
          </div>
        </v-card>

        <!-- Appareils -->
        <v-card v-if="stats.topCameraModels.length" variant="outlined" rounded="lg" class="pa-4">
          <BaseTypography
            text="Appareils les plus utilisés"
            :variant="ITypographyVariant.body1"
            class="font-weight-semiBold mb-3"
          />
          <div class="d-flex flex-wrap ga-2">
            <v-chip
              v-for="m in stats.topCameraModels"
              :key="m.model"
              :prepend-icon="isSmartphoneModel(m.model) ? mdiCellphone : mdiCamera"
              variant="outlined"
              color="primary"
              class="camera-chip"
            >
              {{ m.model }} · {{ m.count }}
            </v-chip>
          </div>
        </v-card>

        <!-- Orientation -->
        <v-card variant="outlined" rounded="lg" class="pa-4">
          <BaseTypography
            text="Style de cadrage"
            :variant="ITypographyVariant.body1"
            class="font-weight-semiBold mb-3"
          />
          <div class="d-flex justify-space-around text-center ga-2">
            <div>
              <v-icon :icon="mdiCropPortrait" color="primary" size="22" class="mb-1" />
              <BaseTypography
                :text="`${stats.orientation.portraitPct}%`"
                :variant="ITypographyVariant.h5"
                class="font-weight-bold text-primary"
              />
              <BaseTypography text="Portrait" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            </div>
            <div>
              <v-icon :icon="mdiCropLandscape" color="primary" size="22" class="mb-1" />
              <BaseTypography
                :text="`${stats.orientation.landscapePct}%`"
                :variant="ITypographyVariant.h5"
                class="font-weight-bold text-primary"
              />
              <BaseTypography text="Paysage" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            </div>
            <div v-if="stats.orientation.squarePct > 0">
              <v-icon :icon="mdiCropSquare" color="primary" size="22" class="mb-1" />
              <BaseTypography
                :text="`${stats.orientation.squarePct}%`"
                :variant="ITypographyVariant.h5"
                class="font-weight-bold text-primary"
              />
              <BaseTypography text="Carré" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            </div>
          </div>
        </v-card>
      </div>

      <!-- Style photographique (EXIF) -->
      <v-card variant="outlined" rounded="lg" class="pa-4 my-4">
        <BaseTypography
          text="Style photographique"
          :variant="ITypographyVariant.body1"
          class="font-weight-semiBold mb-2"
        />
        <BaseTypography
          v-if="!stats.exif.hasEnoughExifData"
          text="Pas encore assez de données techniques (ISO, ouverture, focale) — elles apparaîtront au fil des prochaines photos ajoutées."
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis font-italic"
        />
        <div v-else class="exif-grid">
          <div v-if="stats.exif.iso">
            <div class="d-flex align-center ga-1 mb-1">
              <BaseTypography text="Sensibilité ISO" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
              <v-menu location="top" max-width="1000" content-class="exif-info-tooltip" :close-on-content-click="false">
                <template #activator="{ props: menuProps }">
                  <v-icon v-bind="menuProps" :icon="mdiInformationOutline" size="15" color="grey" class="cursor-pointer" />
                </template>
                <div class="exif-tooltip-content">
                  <BaseTypography
                    text="L'ISO détermine la sensibilité du capteur à la lumière : plus il est élevé, plus l'image est lumineuse — mais plus il y a de bruit numérique."
                    :variant="ITypographyVariant.caption"
                  />
                  <img :src="explicationsImg" alt="Schéma : sensibilité ISO, focale, vitesse d'obturation, ouverture" class="exif-tooltip-img" />
                </div>
              </v-menu>
            </div>
            <div class="d-flex align-center ga-2 mb-1">
              <div class="exif-bucket-label" />
              <BaseTypography text="% des photos" :variant="ITypographyVariant.caption" class="exif-small-text text-medium-emphasis" />
            </div>
            <div v-for="b in stats.exif.iso.buckets" :key="b.label" class="d-flex align-center ga-2 mb-1">
              <BaseTypography :text="b.label" :variant="ITypographyVariant.caption" class="exif-bucket-label exif-small-text" />
              <BaseProgressLinear :progression="String(b.pct)" color="primary" height="6" />
              <BaseTypography :text="`${b.pct}%`" :variant="ITypographyVariant.caption" class="exif-bucket-pct exif-small-text" />
            </div>
          </div>
          <div v-if="stats.exif.focalLength">
            <div class="d-flex align-center ga-1 mb-1">
              <BaseTypography text="Focale" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
              <v-menu location="top" max-width="1000" content-class="exif-info-tooltip" :close-on-content-click="false">
                <template #activator="{ props: menuProps }">
                  <v-icon v-bind="menuProps" :icon="mdiInformationOutline" size="15" color="grey" class="cursor-pointer" />
                </template>
                <div class="exif-tooltip-content">
                  <BaseTypography
                    text="La focale détermine l'angle de champ et le niveau de zoom, en millimètres (mm) : une focale courte donne un angle large, une focale longue rapproche le sujet (zoom)."
                    :variant="ITypographyVariant.caption"
                  />
                  <img :src="explicationsImg" alt="Schéma : sensibilité ISO, focale, vitesse d'obturation, ouverture" class="exif-tooltip-img" />
                </div>
              </v-menu>
            </div>
            <div class="d-flex align-center ga-2 mb-1">
              <div class="exif-bucket-label" />
              <BaseTypography text="% des photos" :variant="ITypographyVariant.caption" class="exif-small-text text-medium-emphasis" />
            </div>
            <div v-for="b in stats.exif.focalLength.buckets" :key="b.label" class="d-flex align-center ga-2 mb-1">
              <BaseTypography :text="b.label" :variant="ITypographyVariant.caption" class="exif-bucket-label exif-small-text" />
              <BaseProgressLinear :progression="String(b.pct)" color="primary" height="6" />
              <BaseTypography :text="`${b.pct}%`" :variant="ITypographyVariant.caption" class="exif-bucket-pct exif-small-text" />
            </div>
          </div>
          <div v-if="stats.exif.shutterSpeed">
            <div class="d-flex align-center ga-1 mb-1">
              <BaseTypography text="Vitesse d'obturation" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
              <v-menu location="top" max-width="1000" content-class="exif-info-tooltip" :close-on-content-click="false">
                <template #activator="{ props: menuProps }">
                  <v-icon v-bind="menuProps" :icon="mdiInformationOutline" size="15" color="grey" class="cursor-pointer" />
                </template>
                <div class="exif-tooltip-content">
                  <BaseTypography
                    text="La vitesse d'obturation détermine combien de temps le capteur est exposé à la lumière : rapide fige le mouvement, lente le floute (mais capte plus de lumière)."
                    :variant="ITypographyVariant.caption"
                  />
                  <img :src="explicationsImg" alt="Schéma : sensibilité ISO, focale, vitesse d'obturation, ouverture" class="exif-tooltip-img" />
                </div>
              </v-menu>
            </div>
            <div class="d-flex align-center ga-2 mb-1">
              <div class="exif-bucket-label" />
              <BaseTypography text="% des photos" :variant="ITypographyVariant.caption" class="exif-small-text text-medium-emphasis" />
            </div>
            <div v-for="b in stats.exif.shutterSpeed.buckets" :key="b.label" class="d-flex align-center ga-2 mb-1">
              <BaseTypography :text="b.label" :variant="ITypographyVariant.caption" class="exif-bucket-label exif-small-text" />
              <BaseProgressLinear :progression="String(b.pct)" color="primary" height="6" />
              <BaseTypography :text="`${b.pct}%`" :variant="ITypographyVariant.caption" class="exif-bucket-pct exif-small-text" />
            </div>
          </div>
          <div v-if="stats.exif.aperture">
            <div class="d-flex align-center ga-1 mb-1">
              <BaseTypography text="Ouverture" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
              <v-menu location="top" max-width="1000" content-class="exif-info-tooltip" :close-on-content-click="false">
                <template #activator="{ props: menuProps }">
                  <v-icon v-bind="menuProps" :icon="mdiInformationOutline" size="15" color="grey" class="cursor-pointer" />
                </template>
                <div class="exif-tooltip-content">
                  <BaseTypography
                    text="L'ouverture du diaphragme détermine la quantité de lumière qui entre dans l'objectif, en f/ : plus le chiffre est petit, plus l'ouverture est grande (flou d'arrière-plan)."
                    :variant="ITypographyVariant.caption"
                  />
                  <img :src="explicationsImg" alt="Schéma : sensibilité ISO, focale, vitesse d'obturation, ouverture" class="exif-tooltip-img" />
                </div>
              </v-menu>
            </div>
            <BaseTypography
              :text="`f/${stats.exif.aperture.mostCommon} en moyenne`"
              :variant="ITypographyVariant.caption"
              class="text-medium-emphasis exif-small-text"
            />
          </div>
        </div>
      </v-card>

      <!-- Adresses : section à part, sous les statistiques photo -->
      <template v-if="stats.addressStats.totalAddresses > 0">
        <div class="d-flex align-center justify-center ga-2 mt-10 mb-4">
          <v-icon :icon="mdiSilverwareForkKnife" color="primary" size="28" />
          <BaseTypography
            text="Statistiques des adresses"
            :variant="ITypographyVariant.h3"
            class="text-black300 font-weight-bold"
          />
        </div>

        <div class="stats-cards-grid mb-10">
          <!-- Pays des adresses -->
          <v-card v-if="stats.addressStats.topCountries.length" variant="outlined" rounded="lg" class="pa-4">
            <BaseTypography
              text="Pays les plus enregistrés"
              :variant="ITypographyVariant.body1"
              class="font-weight-semiBold mb-3"
            />
            <div v-for="c in stats.addressStats.topCountries" :key="c.name" class="mb-3">
              <div class="d-flex align-center justify-space-between mb-1">
                <div class="d-flex align-center ga-2">
                  <img v-if="flagFor(c.name)" :src="flagFor(c.name)" width="20" height="15" class="rounded-sm" alt="" />
                  <BaseTypography :text="c.name" :variant="ITypographyVariant.body2" />
                </div>
                <BaseTypography
                  :text="`${c.count} adresse${c.count > 1 ? 's' : ''}`"
                  :variant="ITypographyVariant.caption"
                  class="text-medium-emphasis"
                />
              </div>
              <BaseProgressLinear
                :progression="String(addressBarPct(c.count, maxAddressCountryCount))"
                color="primary"
                height="6"
              />
            </div>
          </v-card>

          <!-- Villes des adresses -->
          <v-card v-if="stats.addressStats.topCities.length" variant="outlined" rounded="lg" class="pa-4">
            <BaseTypography
              text="Villes les plus enregistrées"
              :variant="ITypographyVariant.body1"
              class="font-weight-semiBold mb-3"
            />
            <div v-for="c in stats.addressStats.topCities" :key="c.name" class="mb-3">
              <div class="d-flex align-center justify-space-between mb-1">
                <BaseTypography :text="c.name" :variant="ITypographyVariant.body2" />
                <BaseTypography
                  :text="`${c.count} adresse${c.count > 1 ? 's' : ''}`"
                  :variant="ITypographyVariant.caption"
                  class="text-medium-emphasis"
                />
              </div>
              <BaseProgressLinear
                :progression="String(addressBarPct(c.count, maxAddressCityCount))"
                color="primary"
                height="6"
              />
            </div>
          </v-card>

          <!-- Types de lieux -->
          <v-card v-if="stats.addressStats.topTypes.length" variant="outlined" rounded="lg" class="pa-4">
            <BaseTypography
              text="Types de lieux enregistrés"
              :variant="ITypographyVariant.body1"
              class="font-weight-semiBold mb-3"
            />
            <div class="d-flex flex-wrap ga-2">
              <v-chip
                v-for="t in stats.addressStats.topTypes"
                :key="t.type"
                :prepend-icon="getAdresseTypeConfig(t.type as IAdresseType).icon"
                variant="outlined"
                :color="getAdresseTypeConfig(t.type as IAdresseType).vuetifyColor"
              >
                {{ t.type }} · {{ t.count }}
              </v-chip>
            </div>
          </v-card>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseProgressLinear from '@/components/ui-kit/containment/BaseProgressLinear.vue'
import EmptyState from '@/components/app/EmptyState.vue'
import HomeSectionHeader from './HomeSectionHeader.vue'
import { getFlagUrl } from '@/helpers/Flag.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAllPays } from '@/services/paysService'
import { usersService, type ProfileStats } from '@/services/usersService'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import explicationsImg from '@/assets/images/explications_appareil_photo.png'
import {
  mdiBookOpenVariant,
  mdiCamera,
  mdiCellphone,
  mdiChartBox,
  mdiChartBoxOutline,
  mdiCropLandscape,
  mdiCropPortrait,
  mdiCropSquare,
  mdiInformationOutline,
  mdiSilverwareForkKnife
} from '@mdi/js'
import { useAuthStore } from '@/stores/authStore'
import { computed, onMounted, ref } from 'vue'

// hideHeader : utilisé par ModalHomeStats.vue, qui affiche déjà "Statistiques" en titre de la
// modale — évite le doublon visuel avec l'en-tête de section ci-dessus quand HomeStats est ouvert
// dans ce contexte plutôt qu'en page dédiée.
const { username, hideHeader = false } = defineProps<{ username: string; hideHeader?: boolean }>()

const authStore = useAuthStore()
const isOwnProfile = computed(() => authStore.currentUsername === username)

const isLoading = ref(true)
const stats = ref<ProfileStats>()
const countryCodeByName = ref<Map<string, string>>(new Map())

const isEmpty = computed(
  () =>
    !stats.value ||
    (stats.value.topCountries.length === 0 &&
      stats.value.topCameraModels.length === 0 &&
      stats.value.mostActiveYear === null &&
      stats.value.addressStats.totalAddresses === 0)
)

const maxCountryPhotos = computed(() => Math.max(1, ...(stats.value?.topCountries.map((c) => c.photoCount) ?? [1])))
const countryBarPct = (photoCount: number) => Math.round((photoCount / maxCountryPhotos.value) * 100)

const maxAddressCountryCount = computed(() =>
  Math.max(1, ...(stats.value?.addressStats.topCountries.map((c) => c.count) ?? [1]))
)
const maxAddressCityCount = computed(() =>
  Math.max(1, ...(stats.value?.addressStats.topCities.map((c) => c.count) ?? [1]))
)
const addressBarPct = (count: number, max: number) => Math.round((count / max) * 100)

const flagFor = (countryName: string): string | undefined => {
  const code = countryCodeByName.value.get(countryName)
  return code ? getFlagUrl(code) : undefined
}

// Heuristique sur le tag EXIF "Model" (seule info dispo — le fabricant n'est pas extrait/stocké
// séparément) : reconnaît les marques/gammes de smartphones les plus courantes pour choisir la
// bonne icône. Best-effort par nature (un boîtier au nom inconnu retombe sur l'icône appareil
// photo), pas une détection garantie à 100%.
const SMARTPHONE_MODEL_PATTERN =
  /iphone|ipad|pixel|galaxy|sm-[a-z0-9]|redmi|xiaomi|poco|oneplus|huawei|honor|realme|oppo|find x|vivo|nokia|moto g|motorola|xperia/i

const isSmartphoneModel = (model: string): boolean => SMARTPHONE_MODEL_PATTERN.test(model)

onMounted(async () => {
  try {
    const [statsResult, pays] = await Promise.all([usersService.getStats(username), getAllPays()])
    stats.value = statsResult
    countryCodeByName.value = new Map(pays.map((p) => [p.nom, p.code]))
  } finally {
    isLoading.value = false
  }
})
</script>

<style scoped>
.stats-quick-card {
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

.stat-number {
  font-weight: 700;
  line-height: 1.1;
}

.stat-label {
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.7;
}

.stats-cards-grid {
  display: grid;
  /* `min(280px, 100%)` plutôt que `280px` : sur un conteneur plus étroit que 280px (modale
     Statistiques sur petit mobile, ex. 320px de large), `minmax(280px, 1fr)` seul force quand
     même une colonne de 280px et déborde du conteneur — jusqu'à être tronqué visuellement par le
     `overflow-hidden` de BaseDialog. `min(280px, 100%)` laisse la colonne se réduire à la largeur
     disponible dans ce cas. */
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 16px;
}

.exif-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 20px;
}

.exif-bucket-label {
  width: 150px;
  flex-shrink: 0;
}

.exif-bucket-pct {
  width: 40px;
  flex-shrink: 0;
  text-align: right;
}

.exif-small-text {
  font-size: 0.7rem;
}

/* Un modèle d'appareil au nom long (ex. "Canon EOS 400D DIGITAL") peut dépasser la largeur de la
   modale sur les mobiles les plus étroits (~320px) : les chips ne passent pas à la ligne par
   défaut, ce qui les fait déborder de la carte (tronquées par le `overflow-hidden` du dialog). */
.camera-chip {
  max-width: 100%;
  height: auto;
}

.camera-chip :deep(.v-chip__content) {
  white-space: normal;
  padding-block: 4px;
}

@media (max-width: 600px) {
  .stat-item {
    padding: 4px 16px;
    min-width: 72px;
  }

  /* Sur mobile, la carte "Style photographique" a bien moins de 240px de large (padding de la
     modale + de la carte déduits) : les largeurs fixes ci-dessus (150px + 40px) ne laissaient
     quasiment plus de place à la barre de progression elle-même, la rendant illisible. */
  .exif-bucket-label {
    width: 96px;
  }

  .exif-bucket-pct {
    width: 34px;
  }
}
</style>

<!-- Non scoped : le contenu d'un v-menu Vuetify est téléporté hors de cet arbre de composant,
     les styles `scoped` ci-dessus ne peuvent donc pas l'atteindre (même contrainte que
     `.tooltip-white` dans BaseToolTip.vue). Fond blanc plutôt que le fond sombre par défaut de
     Vuetify : nécessaire pour que le schéma (image) et le texte restent lisibles. -->
<style>
.exif-info-tooltip {
  background: white !important;
  padding: 0 !important;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.18) !important;
  border: 1px solid rgba(0, 0, 0, 0.08) !important;
}

.exif-tooltip-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  /* Largeur forcée (pas juste `max-width` côté v-menu) : sans elle, le contenu se cale sur la
     largeur du texte (court) et le schéma en hérite via `width: 100%`, illisible en pratique. */
  width: min(960px, 95vw);
}

.exif-tooltip-img {
  width: 100%;
  display: block;
  border-radius: 6px;
}
</style>
