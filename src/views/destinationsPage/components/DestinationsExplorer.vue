<template>
  <div class="destinations-explorer">

    <!-- Sticky bar -->
    <Teleport to="body">
      <Transition name="sticky-slide">
        <div v-if="showSticky" class="sticky-search-bar">
          <div class="sticky-search-inner">
            <div class="sticky-bar-search">
              <div class="sticky-bar-field">
                <BaseInputSelect
                  v-model="selectedPays"
                  :items="paysOptions"
                  hide-details
                  density="compact"
                  placeholder="Pays"
                  @update:model-value="onPaysChanged"
                />
              </div>
              <div class="sticky-bar-divider" />
              <div class="sticky-bar-field">
                <BaseInputSelect
                  v-model="selectedVille"
                  :items="villesOptions"
                  :disabled="!selectedPays"
                  hide-details
                  density="compact"
                  placeholder="Ville"
                />
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Hero -->
    <div ref="dropdownsContainer" class="destinations-hero">
      <div class="destinations-hero-overlay">
        <div class="destinations-hero-content">
          <BaseTypography
            :variant="ITypographyVariant.h1"
            text="Où voulez-vous voyager ?"
            text-color="white"
            class="hero-title font-weight-bold text-center mb-2"
          />
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="Explorez nos destinations et trouvez votre prochaine aventure"
            text-color="white"
            class="text-center mb-8 hero-subtitle"
          />

          <div class="search-bar">
            <div class="search-bar-field">
              <BaseInputSelect
                v-model="selectedPays"
                :items="paysOptions"
                hide-details
                placeholder="Pays"
                @update:model-value="onPaysChanged"
              />
            </div>
            <div class="search-bar-divider d-none d-sm-block" />
            <div class="search-bar-field">
              <BaseInputSelect
                v-model="selectedVille"
                :items="villesOptions"
                :disabled="!selectedPays"
                hide-details
                placeholder="Ville"
              />
            </div>
          </div>

          <!-- Raccourcis pays -->
          <div v-if="!selectedPays" class="d-flex flex-wrap justify-center ga-2 mt-6">
            <v-chip
              v-for="pays in paysOptions.filter(p => p.value)"
              :key="pays.value ?? ''"
              class="pays-chip"
              variant="outlined"
              @click="onPaysChanged(pays.value); selectedPays = pays.value"
            >
              <img v-if="'asset' in pays && pays.asset" :src="pays.asset" :alt="pays.title" class="pays-chip-flag mr-1" />
              {{ pays.title }}
            </v-chip>
          </div>
        </div>
      </div>
    </div>

    <!-- Vue détail d'une ville -->
    <div ref="villeSection" v-if="selectedLieu">
      <BaseDivider class="mb-6" />
      <DestinationVilleDetail :key="selectedLieu.nom" :lieu="selectedLieu" @updated="emit('updated')" />
    </div>

    <!-- Vue pays -->
    <div ref="paysSection" v-else-if="selectedPays && lieuxDuPays.length">
      <BaseDivider class="mb-6" />

      <!-- Infos pays existantes -->
      <DestinationPaysDetail
        v-if="paysData"
        :pays="paysData"
        :lieux="lieuxDuPays"
        @ville-selected="selectedVille = $event"
        @updated="paysData = $event"
      />

      <!-- Pas d'infos pays -->
      <div v-else>
        <div v-if="isAuthenticated" class="d-flex justify-center mb-6">
          <BaseBtnPrimary :text="`Ajouter les infos sur le pays : ${selectedPays}`" @click="openAddInfoPays" />
        </div>
        <DestinationPaysCards :lieux="lieuxDuPays" @ville-selected="selectedVille = $event" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import type { IPays } from '@/interfaces/IPays'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getPays } from '@/services/paysService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import DestinationPaysCards from './DestinationPaysCards.vue'
import DestinationPaysDetail from './DestinationPaysDetail.vue'
import DestinationVilleDetail from './DestinationVilleDetail.vue'
import ModalAddInfoPays from './ModalAddInfoPays.vue'

interface IProps {
  lieux: ILieu[]
}

const props = defineProps<IProps>()
const emit = defineEmits<{ updated: []; paysLocated: [lat: number, lng: number, zoom: number]; paysReset: []; selectionChanged: [hasSelection: boolean] }>()

const { open } = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const selectedPays = ref<string | null>(null)
const selectedVille = ref<string | null>(null)
const paysData = ref<IPays | null>(null)
const paysSection = ref<HTMLElement | null>(null)
const villeSection = ref<HTMLElement | null>(null)
const dropdownsContainer = ref<HTMLElement | null>(null)
const showSticky = ref(false)
let cleanupScroll: (() => void) | null = null

onMounted(() => {
  const main = document.getElementById('main')
  if (!main) {
    return
  }
  const onScroll = () => {
    if (!dropdownsContainer.value) {
      return
    }
    const rect = dropdownsContainer.value.getBoundingClientRect()
    const mainRect = main.getBoundingClientRect()
    showSticky.value = rect.bottom < mainRect.top
  }
  main.addEventListener('scroll', onScroll)
  cleanupScroll = () => main.removeEventListener('scroll', onScroll)
})

onUnmounted(() => {
  cleanupScroll?.()
})

const PEU_IMPORTE = { title: 'Peu importe', value: null }

const PAYS_ISO: Record<string, string> = {
  France: 'fr',
  Grèce: 'gr',
  Italie: 'it',
  Portugal: 'pt',
  Maroc: 'ma',
  Espagne: 'es',
  Allemagne: 'de',
  'Royaume-Uni': 'gb',
  Belgique: 'be',
  Suisse: 'ch',
  'Pays-Bas': 'nl',
  Autriche: 'at',
  Croatie: 'hr',
  Turquie: 'tr',
  Japon: 'jp',
  'États-Unis': 'us',
  Mexique: 'mx',
  Brésil: 'br',
  Australie: 'au',
  Canada: 'ca'
}

const flagUrl = (pays: string) => {
  const iso = PAYS_ISO[pays]
  return iso ? `https://flagcdn.com/w40/${iso}.png` : undefined
}

const paysOptions = computed(() => {
  const pays = Array.from(new Set(props.lieux.filter((l) => l.pays).map((l) => l.pays!))).sort()
  return [PEU_IMPORTE, ...pays.map((p) => ({ title: p, value: p, asset: flagUrl(p) }))]
})

const villesOptions = computed(() => {
  if (!selectedPays.value) {
    return [PEU_IMPORTE]
  }
  const villes = props.lieux.filter((l) => l.pays === selectedPays.value)
  return [PEU_IMPORTE, ...villes.map((l) => ({ title: l.titreAffiche || l.nom, value: l.nom }))]
})

const lieuxDuPays = computed(() => {
  if (!selectedPays.value) {
    return []
  }
  return props.lieux.filter((l) => l.pays === selectedPays.value)
})

const selectedLieu = computed<ILieu | null>(() => {
  if (!selectedVille.value) {
    return null
  }
  return props.lieux.find((l) => l.nom === selectedVille.value) ?? null
})

const onPaysChanged = async (pays: string | null) => {
  selectedVille.value = null
  paysData.value = null
  if (pays) {
    paysData.value = await getPays(pays)
    if (paysData.value?.latitude && paysData.value?.longitude) {
      emit('paysLocated', paysData.value.latitude, paysData.value.longitude, 5)
    }
    nextTick(() => paysSection.value?.scrollIntoView({ behavior: 'smooth' }))
  } else {
    emit('paysReset')
  }
}

watch([selectedPays, selectedVille], ([pays, ville]) => {
  emit('selectionChanged', !!(pays || ville))
})

watch(selectedVille, (ville) => {
  if (ville && selectedLieu.value?.latitude && selectedLieu.value?.longitude) {
    emit('paysLocated', selectedLieu.value.latitude, selectedLieu.value.longitude, 10)
  } else if (paysData.value?.latitude && paysData.value?.longitude) {
    emit('paysLocated', paysData.value.latitude, paysData.value.longitude, 5)
  }
  if (ville) {
    nextTick(() => villeSection.value?.scrollIntoView({ behavior: 'smooth' }))
  } else {
    nextTick(() => paysSection.value?.scrollIntoView({ behavior: 'smooth' }))
  }
})

const openAddInfoPays = () => {
  if (!selectedPays.value) {
    return
  }
  open({
    component: ModalAddInfoPays,
    componentProps: {
      nomPays: selectedPays.value,
      onAdded: (pays: IPays) => {
        paysData.value = pays
      }
    }
  })
}
</script>

<style scoped>
.destinations-explorer {
  padding-bottom: 1rem;
}

.destinations-hero {
  background-image: url('@/assets/images/destinations-BG.jpg');
  background-size: cover;
  background-position: center;
  min-height: 520px;
  display: flex;
  align-items: center;
}

.destinations-hero-overlay {
  width: 100%;
  min-height: 520px;
  background: linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.65) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
}

.destinations-hero-content {
  width: 100%;
  max-width: 700px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.hero-title {
  font-size: 2.2rem !important;
  line-height: 1.2 !important;
  font-weight: bold !important;
  color: white !important;
  text-shadow: 0 2px 8px rgba(0,0,0,0.4);
}

.hero-subtitle {
  opacity: 0.85;
  text-shadow: 0 1px 4px rgba(0,0,0,0.4);
}

.search-bar {
  width: 100%;
  background: rgb(var(--v-theme-white));
  border-radius: 12px;
  display: flex;
  align-items: center;
  padding: 8px 12px;
  gap: 8px;
  box-shadow: 0 4px 24px rgba(0,0,0,0.25);
}

.search-bar-field {
  flex: 1;
  min-width: 0;
}

.search-bar-divider {
  width: 1px;
  height: 32px;
  background: rgba(var(--v-theme-on-surface), 0.15);
  flex-shrink: 0;
}

.pays-chip {
  color: white !important;
  border-color: rgba(255,255,255,0.6) !important;
  cursor: pointer;
  transition: background 0.2s;
}

.pays-chip:hover {
  background: rgba(255,255,255,0.15) !important;
}

.pays-chip-flag {
  width: 18px;
  height: auto;
  border-radius: 2px;
}

/* Sticky bar */
.sticky-search-bar {
  position: fixed;
  top: 64px;
  left: 0;
  right: 0;
  z-index: 1000;
  padding: 10px 24px;
}

.sticky-search-inner {
  max-width: 800px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 16px;
}

.sticky-title {
  white-space: nowrap;
  font-size: 1rem !important;
  opacity: 0.9;
}

.sticky-bar-search {
  flex: 1;
  background: rgb(var(--v-theme-white));
  border-radius: 8px;
  display: flex;
  align-items: center;
  padding: 2px 10px;
  gap: 6px;
  border: 2px solid rgb(var(--v-theme-primary));
  box-shadow: 0 2px 8px rgba(0,0,0,0.12);
}

.sticky-bar-field {
  flex: 1;
  min-width: 0;
}

.sticky-bar-divider {
  width: 1px;
  height: 24px;
  background: rgba(var(--v-theme-on-surface), 0.12);
  flex-shrink: 0;
}

.sticky-search-bar :deep(.v-field__outline) {
  display: none;
}

.sticky-search-bar :deep(.v-field) {
  background: transparent !important;
  box-shadow: none !important;
}

.sticky-slide-enter-active,
.sticky-slide-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}

.sticky-slide-enter-from,
.sticky-slide-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

.search-bar :deep(.v-field__outline) {
  display: none;
}

.search-bar :deep(.v-field) {
  background: transparent !important;
  box-shadow: none !important;
}
</style>
