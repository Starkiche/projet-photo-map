<template>
  <div class="destinations-explorer pa-4">
<BaseTypography :variant="ITypographyVariant.h2" text="Des idées de voyage" class="text-center mb-6" />

    <!-- Sticky bar (desktop uniquement, téléportée dans body pour éviter les problèmes de transform) -->
    <Teleport to="body">
      <div
        v-show="showSticky"
        style="position:fixed;top:64px;left:0;right:0;z-index:1000;background:rgb(var(--v-theme-primary));border-bottom:2px solid white;display:flex;align-items:center;justify-content:center;padding:8px 16px;gap:16px"
      >
        <BaseInputSelect
          v-model="selectedPays"
          :items="paysOptions"
          hide-details
          density="compact"
          style="flex:1;max-width:350px"
          @update:model-value="onPaysChanged"
        />
        <BaseInputSelect
          v-model="selectedVille"
          :items="villesOptions"
          :disabled="!selectedPays"
          hide-details
          density="compact"
          style="flex:1;max-width:350px"
        />
      </div>
    </Teleport>

    <!-- Dropdowns -->
    <div ref="dropdownsContainer" class="dropdowns-bg d-flex justify-center align-center">
      <div class="dropdowns-inner px-4 rounded-lg" style="width: fit-content">
        <v-row justify="center" class="dropdowns-row mb-6">
          <v-col cols="12" sm="6" class="d-flex flex-column">
            <BaseTypography
              :variant="ITypographyVariant.body1"
              text="Sélectionner un pays"
              class="text-center my-2 font-weight-semiBold"
            />
            <BaseInputSelect
              v-model="selectedPays"
              :items="paysOptions"
              hide-details
              @update:model-value="onPaysChanged"
            />
          </v-col>
          <v-col cols="12" sm="6">
            <BaseTypography
              :variant="ITypographyVariant.body1"
              text="Sélectionner une ville"
              class="text-center my-2 font-weight-semiBold"
            />
            <BaseInputSelect v-model="selectedVille" :items="villesOptions" :disabled="!selectedPays" hide-details />
          </v-col>
        </v-row>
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
const emit = defineEmits<{ updated: []; paysLocated: [lat: number, lng: number, zoom: number]; paysReset: [] }>()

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
.dropdowns-bg {
  border-radius: 8px;
}

.dropdowns-inner {
  background-color: rgb(var(--v-theme-primary));
  border: 2px solid white;
}

@media (min-width: 600px) {
  .dropdowns-bg {
    background-image: url('@/assets/images/destinations-BG.jpg');
    background-size: cover;
    background-position: center;
    min-height: 700px;
  }

  .dropdowns-row {
    min-width: 500px;
  }
}

.dropdowns-inner :deep(.v-field-label),
.dropdowns-inner :deep(.v-select__selection),
.dropdowns-inner :deep(.v-field__clearable .v-icon),
.dropdowns-inner :deep(.v-field__append-inner .v-icon) {
  color: black !important;
  opacity: 1;
}

.dropdowns-inner :deep(input) {
  color: transparent !important;
}
</style>

<style>

.v-theme--darkTheme .dropdowns-inner .v-field-label,
.v-theme--darkTheme .dropdowns-inner .v-select__selection,
.v-theme--darkTheme .dropdowns-inner .v-field__clearable .v-icon,
.v-theme--darkTheme .dropdowns-inner .v-field__append-inner .v-icon {
  color: white !important;
  opacity: 1;
}
</style>
