<template>
  <v-container fluid class="pa-0 mb-5">
    <!-- Couverture -->
    <div
      class="hero-parallax"
      :class="{ 'hero-parallax--empty': !albumsCoverUrl }"
      :style="albumsCoverUrl ? { backgroundImage: `url('${albumsCoverUrl}')` } : {}"
    >
      <div class="hero-overlay">
        <BaseTypography :text="pageTitle" :variant="ITypographyVariant.h1" class="hero-title" />
        <span class="hero-subtitle typewriter-text font-italic"
          >{{ typewriterDisplay }}<span class="typewriter-cursor" :class="{ visible: cursorVisible }">|</span></span
        >
      </div>

      <!-- Icônes seules, en haut à droite sur la photo — même traitement que HomeHero.vue (PC et
           mobile identiques). L'ancien couple de boutons pleine largeur ("Modifier"/"Retirer la
           couverture") avait besoin d'être déplacé hors bannière sur mobile pour ne pas chevaucher
           le titre centré ; ces icônes compactes n'ont plus ce problème (vérifié). -->
      <div v-if="isOwnProfile" class="hero-cover-actions">
        <BaseBtnPrimary
          variant="text"
          size="small"
          :icon="mdiCameraOutline"
          :loading="isUploadingAlbumsCover"
          aria-label="Modifier la couverture"
          @click="triggerCoverInput()"
        />
        <BaseBtnPrimary
          v-if="albumsCoverUrl"
          variant="text"
          size="small"
          :icon="mdiDeleteOutline"
          :loading="isUploadingAlbumsCover"
          aria-label="Retirer la couverture"
          @click="onRemoveAlbumsCover"
        />
      </div>
      <input ref="coverInputRef" type="file" accept="image/*" class="d-none" @change="onCoverSelected" />
    </div>

    <v-row class="align-start">
      <!-- Colonne filtres (desktop uniquement) -->
      <v-col v-if="!mobile" cols="3" xl="2" class="filters-col">
        <VoyagesListSideFilter :username="username" />
      </v-col>

      <!-- Colonne contenu principal -->
      <v-col :cols="mobile ? 12 : 9" :xl="mobile ? 12 : 10">
        <!-- Bouton filtres (mobile seulement) — "Ajouter un album" est un bouton flottant, voir plus bas -->
        <v-col v-if="mobile" class="d-flex align-center justify-center ga-3 my-2">
          <BaseBtnSecondary :prepend-icon="mdiTune" text="Filtres" @click="openFilters()" />
        </v-col>

        <!-- Filtres actifs -->
        <div v-if="activeFilterChips.length" class="d-flex flex-wrap ga-2 px-4 pb-2">
          <v-chip
            v-for="chip in activeFilterChips"
            :key="chip.key"
            closable
            size="small"
            color="#4a90d9"
            variant="flat"
            style="color: black"
            @click="removeFilter(chip.key)"
            @click:close="removeFilter(chip.key)"
          >
            {{ chip.label }}
          </v-chip>
        </div>

        <template v-if="displayedVoyages.length">
          <div v-for="[year, groupedByYear] in voyagesByYear" :key="year">
            <v-row class="my-6 justify-center">
              <v-col class="text-center">
                <BaseDivider class="ma-5" />
                <BaseTypography :text="String(year)" :variant="ITypographyVariant.h1" class="font-weight-bold" />
              </v-col>
            </v-row>
            <v-row>
              <v-col
                v-for="voyage in groupedByYear"
                :key="voyage.id"
                cols="12"
                sm="6"
                md="6"
                lg="6"
                xl="4"
                class="px-4"
              >
                <VoyageCard
                  :card-infos="voyage"
                  :max-width="360"
                  :min-height="420"
                  :is-own-profile="isOwnProfile"
                  @image-settled="onImageSettled"
                />
              </v-col>
            </v-row>
          </div>
        </template>
        <EmptyState
          v-else-if="!allVoyages.length"
          :icon="mdiBagSuitcaseOutline"
          :title="isOwnProfile ? 'Vous n\'avez pas encore d\'album' : 'Aucun album pour l\'instant'"
          :subtitle="isOwnProfile ? 'Créez votre premier album pour y ajouter vos photos et le partager.' : undefined"
          :cta-text="isOwnProfile ? 'Créer un album' : undefined"
          :cta-icon="mdiPlus"
          class="mb-3"
          @cta-click="openAddVoyageModal"
        />
        <v-row class="d-flex flex-column align-center justify-center mb-3" v-else>
          <v-icon :icon="mdiAlertCircleOutline" color="red500" size="large" />
          <BaseTypography
            class="text-red500 font-weight-bold"
            text="Aucun album ne correspond aux critères de recherche"
            :variant="ITypographyVariant.h2"
          />
          <BaseTypography
            class="text-black700 font-weight-bold"
            text="Si vous avez appliqué des filtres, essayez de les changer ou supprimez-les"
            :variant="ITypographyVariant.h4"
          />
          <img src="@/assets/images/ileDeserte.png" id="no_result_voyage" height="400px" alt="photo-no-result" />
        </v-row>
      </v-col>
    </v-row>
    <ScrollToTopButton />
    <HelpButton v-if="isOwnProfile" page-key="albums" extra-raised />

    <!-- Même gabarit que HelpButton.vue (anneau + bouton circulaire élevé), positionné entre lui et
         ScrollToTopButton (position "raised" habituelle de HelpButton, repoussé à "extra-raised"
         ci-dessus pour lui laisser la place) — demande explicite, même traitement que le bouton
         "Ajouter une adresse" de AdressesPage.vue. -->
    <div v-if="isOwnProfile && allVoyages.length" class="add-voyage-fab-wrapper">
      <svg class="add-voyage-fab-ring" width="56" height="56" viewBox="0 0 56 56">
        <circle class="add-voyage-fab-ring__circle" cx="28" cy="28" r="26" fill="none" stroke-width="3" />
      </svg>
      <v-btn
        :icon="mdiPlus"
        class="add-voyage-fab"
        size="44"
        variant="elevated"
        color="primary"
        title="Ajouter un album"
        @click="openAddVoyageModal"
      />
    </div>
  </v-container>
</template>

<script setup lang="ts">
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import ModalCropImage from '@/components/app/ModalCropImage.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'
import { getInterestByValue } from '@/constants/photographyInterests'
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService } from '@/services/usersService'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiAlertCircleOutline, mdiBagSuitcaseOutline, mdiCameraOutline, mdiDeleteOutline, mdiPlus, mdiTune } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import VoyageCard from './components/VoyageCard.vue'
import VoyagesListSideFilter from './components/VoyagesListSideFilter.vue'
import type { IVoyage } from './interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

const props = defineProps<{ username: string }>()

const { mobile } = useDisplay()
const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter } = useFilterVoyagesStore()
const { toggle_sidebar, sidebarProps } = storeToRefs(useGlobalStore())

// Le sidebar mobile (drawer générique piloté par `meta.sidebar`) instancie
// `VoyagesListSideFilter` séparément de la colonne desktop ci-dessus — il a besoin
// du même `username` pour scoper ses filtres au bon profil.
sidebarProps.value = { username: props.username }

const activeFilterChips = computed(() => {
  const f = voyageListFilter.value
  if (!f) return []
  const chips: { key: string; label: string }[] = []
  if (f.country) chips.push({ key: 'country', label: f.country })
  if (f.location) chips.push({ key: 'location', label: f.location })
  if (f.startDate && f.endDate) chips.push({ key: 'dates', label: `${f.startDate} → ${f.endDate}` })
  else if (f.startDate) chips.push({ key: 'dates', label: `À partir du ${f.startDate}` })
  f.tags.forEach((t) => chips.push({ key: `tag:${t}`, label: getInterestByValue(t)?.label ?? t }))
  return chips
})

const removeFilter = (key: string) => {
  const f = { ...voyageListFilter.value! }
  if (key === 'country') {
    f.country = ''
    f.location = ''
  } else if (key === 'location') f.location = ''
  else if (key === 'dates') {
    f.startDate = ''
    f.endDate = ''
  } else if (key.startsWith('tag:')) f.tags = f.tags.filter((t) => `tag:${t}` !== key)
  setVoyageListFilter(f)
}
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const { getVoyagesList } = useGetVoyagesList()
const authStore = useAuthStore()
const isOwnProfile = computed(() => authStore.currentUsername === props.username)
const displayName = ref(props.username)
const pageTitle = computed(() => (isOwnProfile.value ? 'Mes Albums' : `Albums de ${displayName.value}`))

// Bannière plus courte que la couverture du profil : le ratio doit rester identique à celui
// utilisé côté serveur (resize 1920x640) et dans le CSS (.hero-parallax) pour que le cadre du
// cropper corresponde exactement à ce qui s'affiche.
const ALBUMS_COVER_ASPECT_RATIO = 1920 / 640

const { isUploadingAlbumsCover, uploadAlbumsCover, removeAlbumsCover } = useProfileMedia()
const albumsCoverUrl = ref<string | undefined>()
const coverInputRef = ref<HTMLInputElement>()

const triggerCoverInput = () => coverInputRef.value?.click()

const onCoverSelected = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  ;(event.target as HTMLInputElement).value = ''
  if (!file) return
  modalStore.open({
    component: ModalCropImage,
    componentProps: {
      file,
      aspectRatio: ALBUMS_COVER_ASPECT_RATIO,
      onCropped: async (blob: Blob) => {
        const result = await uploadAlbumsCover(blob)
        if (result) albumsCoverUrl.value = result.albumsCoverUrl
      }
    }
  })
}

const onRemoveAlbumsCover = async () => {
  const result = await removeAlbumsCover()
  if (result) albumsCoverUrl.value = result.albumsCoverUrl
}

const openFilters = () => {
  toggle_sidebar.value = true
}

const displayedVoyages = ref<IVoyage[]>([])
const allVoyages = ref<IVoyage[]>([])

// Typewriter
const typewriterDisplay = ref('')
const cursorVisible = ref(true)
let typewriterInterval: ReturnType<typeof setInterval> | null = null
let cursorInterval: ReturnType<typeof setInterval> | null = null

const buildTypewriterText = (voyages: IVoyage[]): string => {
  const voyageCount = voyages.length
  const countryCount = new Set(voyages.flatMap((v) => v.countries ?? [])).size
  const locationCount = new Set(voyages.flatMap((v) => v.locations ?? [])).size
  return `${voyageCount} albums, ${countryCount} pays, ${locationCount} lieux...`
}

const startTypewriter = (text: string) => {
  typewriterDisplay.value = ''
  let index = 0
  cursorInterval = setInterval(() => {
    cursorVisible.value = !cursorVisible.value
  }, 500)
  typewriterInterval = setInterval(() => {
    if (index < text.length) {
      typewriterDisplay.value += text[index]
      index++
    } else {
      if (typewriterInterval) {
        clearInterval(typewriterInterval)
        typewriterInterval = null
      }
    }
  }, 75)
}

const settledCount = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= displayedVoyages.value.length) {
    if (loaderTimeout) clearTimeout(loaderTimeout)
    loaderStore.hide()
  }
}

const voyagesByYear = computed(() => {
  const grouped: Record<number, IVoyage[]> = {}

  displayedVoyages.value.forEach((voyage) => {
    const parseDate = (dateStr: string) => {
      const parts = dateStr.split('-').map(Number)
      return parts[2] || 0
    }
    const year = parseDate(voyage.startDate)
    if (!grouped[year]) {
      grouped[year] = []
    }
    grouped[year].push(voyage)
  })

  // Trier les années par ordre décroissant (plus récent d'abord)
  return Object.keys(grouped)
    .map(Number)
    .sort((a, b) => b - a)
    .reduce(
      (result: [number, IVoyage[]][], year) => {
        result.push([year, grouped[year]!])
        return result
      },
      [] as [number, IVoyage[]][]
    )
})

bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, async () => {
  reloadList()
})

const reloadList = async () => {
  allVoyages.value = await getVoyagesList(props.username)
  startTypewriter(buildTypewriterText(allVoyages.value))
  // `displayedVoyages` (ce qui est réellement affiché) n'est peuplé que par updateFilters() — sans
  // cet appel, un album supprimé reste visible tant que allVoyages a changé mais pas les filtres.
  await updateFilters()
}

const openAddVoyageModal = () => {
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

const updateFilters = async () => {
  const filterTags = voyageListFilter.value?.tags ?? []
  const filterCountry = (voyageListFilter.value?.country ?? '').toUpperCase()
  const filterLocation = (voyageListFilter.value?.location ?? '').toUpperCase()
  const filterStartDate = voyageListFilter.value?.startDate ?? ''
  const filterEndDate = voyageListFilter.value?.endDate ?? ''

  displayedVoyages.value = allVoyages.value.filter((voyage: IVoyage) => {
    let match = true
    // Tags : l'album doit avoir au moins un des tags sélectionnés (élargit la recherche
    // plutôt que de restreindre à une intersection stricte)
    if (filterTags.length) {
      match = match && filterTags.some((t: string) => voyage.tags?.includes(t))
    }
    // Pays
    if (filterCountry) {
      match = match && (voyage.countries ?? []).some((c) => c.toUpperCase() === filterCountry)
    }
    // Lieu
    if (filterLocation && Array.isArray(voyage.locations)) {
      const voyageLocations = voyage.locations.map((l) => l.toUpperCase())
      match = match && voyageLocations.includes(filterLocation)
    }
    // Dates (accepte format DD-MM-YYYY ou DD/MM/YYYY)
    // Vérifier le chevauchement: voyage doit finir après le début du filtre ET commencer avant la fin du filtre
    if (filterStartDate && voyage.endDate) {
      const norm = (d: string) => d.replace(/\//g, '-')
      const [d1, m1, y1] = norm(filterStartDate).split('-')
      const [d2, m2, y2] = norm(voyage.endDate).split('-')
      const filterDate = new Date(`${y1}-${m1}-${d1}`)
      const voyageEndDate = new Date(`${y2}-${m2}-${d2}`)
      match = match && voyageEndDate >= filterDate
    }
    if (filterEndDate && voyage.startDate) {
      const norm = (d: string) => d.replace(/\//g, '-')
      const [d1, m1, y1] = norm(filterEndDate).split('-')
      const [d2, m2, y2] = norm(voyage.startDate).split('-')
      const filterDate = new Date(`${y1}-${m1}-${d1}`)
      const voyageStartDate = new Date(`${y2}-${m2}-${d2}`)
      match = match && voyageStartDate <= filterDate
    }
    return match
  })

  // Trier par date de début du plus récent au plus ancien
  displayedVoyages.value.sort((a: IVoyage, b: IVoyage) => {
    const parseDate = (dateStr: string) => {
      const [day, month, year] = dateStr.split('-').map(Number)
      return new Date(year || 0, (month || 1) - 1, day || 1).getTime()
    }
    return parseDate(b.startDate) - parseDate(a.startDate)
  })
}

watch(voyageListFilter, () => updateFilters(), { deep: true })

onMounted(async () => {
  loaderStore.show()
  usersService.getByUsername(props.username).then((profile) => {
    albumsCoverUrl.value = profile.albumsCoverUrl
    displayName.value = profile.displayName || profile.username
  })
  await reloadList()
  if (!displayedVoyages.value.length) {
    loaderStore.hide()
    return
  }
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
})

onUnmounted(() => {
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
  if (typewriterInterval) {
    clearInterval(typewriterInterval)
  }
  if (cursorInterval) {
    clearInterval(cursorInterval)
  }
})
</script>

<style scoped lang="scss">
.hero-parallax {
  width: 100%;
  /* Même contrainte que la couverture du profil (HomeHero.vue) : le ratio doit être fixe et
     identique à celui du cropper (ALBUMS_COVER_ASPECT_RATIO, 1920/640) pour que le cadre
     affiché corresponde exactement au cadre recadré, quel que soit l'écran. Pas de
     `background-attachment: fixed` non plus, pour ne pas faire défiler l'image au scroll. */
  aspect-ratio: 3 / 1;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  position: relative;
}

.hero-parallax--empty {
  background-color: #9e9e9e;
}

/* Fond semi-opaque : contraste garanti quelle que soit la couleur de la photo sous ces icônes. */
.hero-cover-actions {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  gap: 8px;
}

.hero-cover-actions .v-btn {
  color: white !important;
  background: rgba(0, 0, 0, 0.45) !important;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.hero-title {
  color: #fff !important;
  font-weight: 700;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}

/* Mobile uniquement : à la taille h1 normale, "Mes Albums" (titre centré) est assez large pour
   passer sous les icônes de couverture ancrées en haut à droite (mesuré : le titre débordait
   jusqu'à x=298 sur un écran de 390px, les icônes commençant à x=286). Réduit ici pour laisser
   une marge de sécurité, plutôt que de repositionner les icônes (elles doivent rester dans le
   coin, cf. demande explicite). */
@media (max-width: 600px) {
  .hero-title {
    font-size: 24px !important;
  }
}

.typewriter-text {
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  font-size: 1.5rem;
  font-weight: 400;
  font-family: 'Courier New', monospace;
  text-align: center;
  width: 100%;
  display: block;
}

.typewriter-cursor {
  opacity: 0;
  transition: opacity 0.1s;

  &.visible {
    opacity: 1;
  }
}

.filters-col {
  position: sticky;
  top: 0;
  height: calc(100vh - 4rem);
  display: flex;
  flex-direction: column;
}

/* Occupe la position "raised" habituelle de HelpButton (repoussé à "extra-raised" ci-dessus) —
   mêmes dimensions/construction que .help-btn-wrapper / .add-adresse-fab-wrapper (AdressesPage.vue). */
.add-voyage-fab-wrapper {
  position: fixed !important;
  bottom: 96px;
  right: 30px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.add-voyage-fab-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.add-voyage-fab-ring__circle {
  stroke: rgba(128, 128, 128, 0.25);
}

.add-voyage-fab {
  position: absolute;
  top: 6px;
  left: 6px;
}

@media (max-width: 1023px) {
  .add-voyage-fab-wrapper {
    bottom: 152px;
  }
}
</style>
