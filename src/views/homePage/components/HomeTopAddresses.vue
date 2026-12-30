<template>
  <!-- Sur la page profil, au-dessus de la vitrine, sur une ligne qui défile. Visiteur : section affichée seulement si le profil a au moins une top adresse.
       Propriétaire : toujours affichée, avec des cases vides "+" pour les emplacements libres (selon
       l'offre, même plafond que le backend, MAX_TOP_ADDRESSES). -->
  <section v-if="isVisible" class="top-addresses">
    <HomeSectionHeader
      :icon="mdiSilverwareForkKnife"
      title="Meilleures adresses"
      :subtitle="isOwnProfile ? `${topAddresses.length} / ${MAX_TOP_ADDRESSES} adresses coup de cœur` : `Les adresses coup de cœur de ${displayName || username}`"
    />

    <div v-if="isLoading && !loaded" class="d-flex justify-center py-6">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else class="top-addresses-grid">
      <!-- Bloc cliquable (pas un <button>) : il contient lui-même le bouton de retrait, et un
           bouton ne peut pas en contenir un autre. -->
      <div
        v-for="adresse in topAddresses"
        :key="adresse.id"
        role="button"
        tabindex="0"
        class="top-address-card"
        :style="adresse.mainPicSrc ? { backgroundImage: `url(${adressePicThumb(adresse)})` } : { background: typeOf(adresse).hexColor }"
        @click="selectedAdresse = adresse"
        @keydown.enter="selectedAdresse = adresse"
      >
        <span class="top-address-card__overlay" />
        <!-- Propriétaire : retire l'adresse de ses top adresses (l'adresse elle-même est conservée). -->
        <button
          v-if="isOwnProfile"
          type="button"
          class="top-address-card__remove"
          :disabled="removingId === adresse.id"
          aria-label="Retirer des top adresses"
          title="Retirer des top adresses"
          @click.stop="removeTopAddress(adresse)"
        >
          <v-progress-circular v-if="removingId === adresse.id" indeterminate size="14" width="2" color="pmWhite" />
          <v-icon v-else :icon="mdiClose" size="16" color="pmWhite" />
        </button>
        <span class="top-address-card__type" :style="{ background: typeOf(adresse).hexColor }">
          <v-icon :icon="typeOf(adresse).icon" size="16" color="white" />
        </span>
        <span class="top-address-card__text">
          <span class="top-address-card__title">{{ adresse.title }}</span>
          <span v-if="adresse.city || adresse.country" class="top-address-card__place">
            {{ [adresse.city, adresse.country].filter(Boolean).join(', ') }}
          </span>
        </span>
      </div>

      <!-- Emplacements libres (propriétaire uniquement) : ouvre le choix parmi ses adresses. -->
      <template v-if="isOwnProfile">
        <button
          v-for="slot in emptySlots"
          :key="`empty-${slot}`"
          type="button"
          class="top-address-card top-address-card--empty"
          aria-label="Ajouter une top adresse"
          @click="openPicker()"
        >
          <v-icon :icon="mdiPlus" size="48" />
        </button>
      </template>
    </div>

    <AdresseCardSidebar :adresse="selectedAdresse" :is-own-profile="isOwnProfile" @close="selectedAdresse = null" />
  </section>
</template>

<script setup lang="ts">
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import { useGetAdressesList } from '@/composables/adresses/useGetAdressesList'
import { useToggleTopAddress } from '@/composables/adresses/useToggleTopAddress'
import { adressePicThumb } from '@/helpers/AdressePic.helper'
import { PLAN_LIMITS } from '@/constants/plans'
import { usePlanStore } from '@/stores/planStore'
import useModalStore from '@/stores/modalStore'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import AdresseCardSidebar from '@/views/adressesPage/components/AdresseCardSidebar.vue'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiClose, mdiPlus, mdiSilverwareForkKnife } from '@mdi/js'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import HomeSectionHeader from './HomeSectionHeader.vue'
import ModalPickTopAddress from './ModalPickTopAddress.vue'

// Adresses mises en avant sur le profil (colonne addresses."isTopAddress", route
// PATCH /api/addresses/:id/top, publiques uniquement). Section recréée après la refonte du profil,
// qui avait supprimé l'ancienne (HomeAdresses.vue).
// Selon l'offre : 6 / 12 cases sur son profil. Toutes les adresses en vitrine restent affichées
// (au plus 12, ex. après la fin du premium) ; chez quelqu'un d'autre, sans case vide.
const planStore = usePlanStore()
const MAX_TOP_ADDRESSES = computed(() => planStore.limits.topAddresses)

// `displayName` : nom affiché du profil consulté (ou son pseudo), pour le titre de la section.
const props = defineProps<{ username: string; isOwnProfile: boolean; displayName?: string }>()

const modalStore = useModalStore()
const { getAdressesList, isLoading } = useGetAdressesList()

const loadedAdresses = ref<IAdresse[]>([])
const loaded = ref(false)
const selectedAdresse = ref<IAdresse | null>(null)

const topAddresses = computed(() => loadedAdresses.value.filter((a) => a.isTopAddress).slice(0, PLAN_LIMITS.premium.topAddresses))
const emptySlots = computed(() => (props.isOwnProfile ? Math.max(0, MAX_TOP_ADDRESSES.value - topAddresses.value.length) : 0))

// Section affichée : toujours sur son propre profil, sinon seulement avec au moins une top adresse.
// (Chaque section du profil a son propre trait de séparation au-dessus de son titre.)
const isVisible = computed(() => props.isOwnProfile || topAddresses.value.length > 0)

const typeOf = (adresse: IAdresse) => getAdresseTypeConfig(adresse.typeOfAdress?.[0])

const load = async () => {
  loadedAdresses.value = (await getAdressesList(props.username, { top: true })) ?? []
  loaded.value = true
}

// Retrait direct depuis la carte (sans confirmation : réversible, l'adresse reste dans sa base).
// La liste se recharge via TRIGGER_RELOAD_ADRESSES, émis par useToggleTopAddress.
const { toggleTopAddress } = useToggleTopAddress()
const removingId = ref<number | null>(null)
const removeTopAddress = async (adresse: IAdresse) => {
  removingId.value = adresse.id
  await toggleTopAddress(adresse.id, false)
  removingId.value = null
}

const openPicker = () => {
  modalStore.open({ component: ModalPickTopAddress, componentProps: { username: props.username } })
}

// Ajout / retrait d'une top adresse, ou modification / suppression depuis la fiche : la liste est
// rechargée (événement émis par useToggleTopAddress et les autres actions sur une adresse).
const onReload = () => load()

onMounted(() => {
  load()
  bus.on(EventBusName.TRIGGER_RELOAD_ADRESSES, onReload)
})

onUnmounted(() => {
  bus.off(EventBusName.TRIGGER_RELOAD_ADRESSES, onReload)
})

watch(
  () => props.username,
  () => load()
)
</script>

<style scoped>
/* Une seule ligne qui défile horizontalement (cartes calées au défilement), quel que soit le nombre
   d'adresses ; marge basse pour l'ombre des cartes, rognée sinon par le défilement. */
.top-addresses-grid {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  margin: 0 -4px;
  padding: 2px 4px 10px;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
}

@media (max-width: 559px) {
  .top-addresses-grid {
    gap: 10px;
  }
}

.top-address-card {
  flex: 0 0 220px;
  scroll-snap-align: start;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  padding: 10px 12px;
  border-radius: var(--pm-radius-lg);
  background-size: cover;
  background-position: center;
  box-shadow: var(--pm-shadow-md);
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}

@media (max-width: 559px) {
  .top-address-card {
    flex-basis: 160px;
  }
}

.top-address-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--pm-shadow-md);
}

/* Dégradé sombre en bas : texte blanc lisible quelle que soit la photo. */
.top-address-card__overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(var(--v-theme-pmBlack), 0) 35%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)) 100%);
}

/* Croix de retrait (son propre profil) en haut à gauche ; pastille du type en haut à droite.
   Bouton simple : rond noir bien opaque, sans bordure ni contour, pas de changement de couleur au
   survol / au focus (juste un léger enfoncement à l'appui). Croix en blanc fixe (rgb(var(--v-theme-pmWhite))) : la couleur
   de thème "white" vaut rgb(var(--v-theme-pmInk)) en mode sombre. */
.top-address-card__remove {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 50%;
  appearance: none;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.12s ease;
}

.top-address-card__remove:active {
  transform: scale(0.9);
}

.top-address-card__type {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  box-shadow: var(--pm-ring-focus);
}

.top-address-card__text {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: rgb(var(--v-theme-pmWhite));
}

.top-address-card__title,
.top-address-card__place {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.top-address-card__title {
  font-size: var(--pm-text-md);
  font-weight: 700;
  text-shadow: 0 1px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.top-address-card__place {
  font-size: var(--pm-text-xs);
  opacity: var(--pm-alpha-90);
}

/* Emplacement libre : carte vide en pointillés, gros "+" au centre. */
.top-address-card--empty {
  align-items: center;
  justify-content: center;
  border: 2px dashed rgba(var(--v-theme-primary), var(--pm-alpha-50));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  box-shadow: none;
  color: rgb(var(--v-theme-primaryText));
}

.top-address-card--empty:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  box-shadow: none;
}
</style>
