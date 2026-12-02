<template>
  <!-- Panneau « Adresses de la communauté » (page Adresses) : membres qui ont des adresses visibles,
       comptes suivis d'abord. Un clic ouvre la page Adresses de la personne. Panneau à droite sur PC
       comme sur téléphone (pleine largeur sur téléphone). -->
  <Transition name="community-backdrop">
    <div v-if="open" class="community-backdrop" @click="open = false" />
  </Transition>

  <Transition name="community-slide">
    <aside v-if="open" class="community-panel" role="dialog" aria-modal="true" aria-labelledby="community-panel-title">
      <header class="community-panel__header">
        <div id="community-panel-title" class="pm-text-lg font-weight-bold flex-grow-1">Adresses de la communauté</div>
        <PmIconBtn :icon="mdiClose" label="Fermer" @click="open = false" />
      </header>

      <div class="px-4 pb-2">
        <BaseInputTextFields
          v-model="search"
          label="Rechercher un membre"
          :prepend-inner-icon="mdiMagnify"
          clearable
          rounded
          hide-details
        />
      </div>

      <div class="community-panel__list">
        <!-- Chez quelqu'un d'autre : retour direct à ses propres adresses. -->
        <button v-if="!isOwnProfile && authStore.currentUsername" type="button" class="community-row" @click="goTo(authStore.currentUsername)">
          <v-avatar size="40" color="primary" class="flex-shrink-0">
            <v-icon :icon="mdiMapMarkerStar" size="20" color="pmWhite" />
          </v-avatar>
          <div class="community-row__text">
            <div class="pm-text-md font-weight-bold text-truncate">Mes adresses</div>
          </div>
          <v-icon :icon="mdiChevronRight" size="20" class="text-medium-emphasis flex-shrink-0" />
        </button>

        <template v-if="isLoading">
          <v-skeleton-loader v-for="n in 5" :key="n" type="list-item-avatar-two-line" />
        </template>

        <div v-else-if="!owners.length" class="community-panel__empty">
          <v-icon :icon="mdiAccountGroupOutline" size="32" color="primary" />
          <div class="pm-text-md font-weight-bold">Personne n’a encore partagé d’adresse</div>
          <div class="pm-text-sm text-medium-emphasis">Les adresses des autres membres apparaîtront ici.</div>
        </div>

        <div v-else-if="!sections.length" class="community-panel__empty">
          <div class="pm-text-sm text-medium-emphasis">Aucun membre ne correspond à « {{ search }} ».</div>
        </div>

        <section v-for="section in sections" v-else :key="section.key">
          <h3 class="community-panel__section">{{ section.title }}</h3>
          <!-- Carte en ligne menant à ses adresses ; « retour » ramène ensuite à ses propres adresses
               (ProfileContextBar.vue). -->
          <div class="d-flex flex-column ga-2 px-2">
            <AdresseOwnerCard
              v-for="owner in section.items"
              :key="owner.username"
              :owner="owner"
              :to="ownerRoute(owner.username)"
              :current="owner.username === username"
              @click="open = false"
            />
          </div>
        </section>
      </div>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { loadAddressOwners } from '@/services/adressesService'
import { useAuthStore } from '@/stores/authStore'
import { ADDRESSES_BACK_QUERY, ADDRESSES_BACK_VALUE } from '@/views/adressesPage/adressesBackLink'
import type { IAdresseOwner } from '@/views/adressesPage/interfaces/IAdresseOwner'
import AdresseOwnerCard from './AdresseOwnerCard.vue'
import {
  mdiAccountGroupOutline,
  mdiChevronRight,
  mdiClose,
  mdiMagnify,
  mdiMapMarkerStar
} from '@mdi/js'
import { computed, onUnmounted, ref, watch } from 'vue'

const { username, isOwnProfile } = defineProps<{
  // Profil dont la page Adresses est affichée (mis en avant dans la liste).
  username: string
  isOwnProfile: boolean
}>()
const open = defineModel<boolean>('open', { default: false })

const authStore = useAuthStore()

const owners = ref<IAdresseOwner[]>([])
const isLoading = ref(false)
const hasLoaded = ref(false)
const search = ref<string | null>('')

// Recherche insensible à la casse et aux accents (« elo » trouve « Éloïse »).
const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const sections = computed(() => {
  const query = normalize((search.value ?? '').trim())
  const matches = query
    ? owners.value.filter((o) => normalize(`${o.displayName ?? ''} ${o.username}`).includes(query))
    : owners.value
  return [
    { key: 'followed', title: 'Vos abonnements', items: matches.filter((o) => o.isFollowed) },
    { key: 'others', title: 'Autres membres', items: matches.filter((o) => !o.isFollowed) }
  ].filter((section) => section.items.length)
})

const load = async () => {
  isLoading.value = true
  try {
    // Champs de la carte complétés s'ils manquent (serveur pas encore à jour) : sans vitrine ni
    // centres d'intérêt, ExploreUserCard plantait et figeait le panneau, vide et impossible à fermer.
    owners.value = (await loadAddressOwners()).map((owner) => ({
      ...owner,
      interests: owner.interests ?? [],
      featuredPhotos: owner.featuredPhotos ?? [],
      badgeCatalog: owner.badgeCatalog ?? [],
      topPlaces: owner.topPlaces ?? []
    }))
    hasLoaded.value = true
  } finally {
    isLoading.value = false
  }
}

// `retour=adresses` : le bouton retour du bandeau de la personne ramène à ses propres adresses
// plutôt qu'à son profil (ProfileContextBar.vue).
const ownerRoute = (target: string) => ({
  name: RouteName.ADRESSES,
  params: { username: target },
  query: { [ADDRESSES_BACK_QUERY]: ADDRESSES_BACK_VALUE }
})

const goTo = (target: string) => {
  open.value = false
  if (target === username) return
  void router.push({ name: RouteName.ADRESSES, params: { username: target } })
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') open.value = false
}

// Chargé à la première ouverture seulement (la page est remontée à chaque changement de profil).
watch(open, (isOpen) => {
  if (isOpen) {
    if (!hasLoaded.value) void load()
    window.addEventListener('keydown', onKeydown)
  } else {
    window.removeEventListener('keydown', onKeydown)
    search.value = ''
  }
})

onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped lang="scss">
/* Mêmes étages que la fiche d'une adresse (AdresseCardSidebar.vue) : au-dessus de la barre du
   haut (1005) et sous les menus Vuetify (2000). */
.community-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
  z-index: 1899;
}

.community-panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 380px;
  max-width: 100vw;
  z-index: 1900;
  display: flex;
  flex-direction: column;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: var(--pm-shadow-md);
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
}

.community-panel__header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 8px 12px 16px;
}

.community-panel__list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 8px 16px;
}

.community-panel__section {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  padding: 14px 8px 6px;
}

.community-panel__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 32px 16px;
  text-align: center;
}

.community-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px;
  border-radius: var(--pm-radius-sm);
  text-align: left;
  color: inherit;
  transition: background-color 0.15s ease;

  &:hover,
  &:focus-visible {
    background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  }
}

.community-row__text {
  flex: 1;
  min-width: 0;
}

@media (max-width: 559px) {
  .community-panel {
    width: 100vw;
  }
}

.community-backdrop-enter-active,
.community-backdrop-leave-active {
  transition: opacity 0.2s ease;
}

.community-backdrop-enter-from,
.community-backdrop-leave-to {
  opacity: 0;
}

.community-slide-enter-active,
.community-slide-leave-active {
  transition: transform 0.25s ease;
}

.community-slide-enter-from,
.community-slide-leave-to {
  transform: translateX(100%);
}
</style>
