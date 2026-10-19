<template>
  <!-- `<v-theme-provider theme="lightTheme">` (pas juste une classe CSS) : cette carte a un fond
       blanc fixe (.voyage-card, "#ffffff !important") quel que soit le thème de l'appli, mais son
       texte suit lui le thème global — en mode sombre il devient clair (pensé pour un fond sombre),
       quasi invisible ici. Un simple `class="v-theme--lightTheme"` ne suffit PAS : chaque composant
       Vuetify imbriqué (v-card, v-chip, v-btn...) applique SA PROPRE classe de thème sur lui-même en
       lisant le contexte de thème ambiant (injecté), ce qui réécrase silencieusement n'importe quelle
       classe posée plus haut dans le DOM. `<v-theme-provider>` remplace ce contexte injecté pour tous
       les descendants (demande explicite : "laisse comme si c'était en mode clair"). -->
  <v-theme-provider theme="lightTheme">
    <!-- Wrapper livre -->
    <div
      class="book-wrapper mx-auto"
      :class="{ 'book-wrapper--menu-open': settingsOpen }"
      :style="{ maxWidth: (props.maxWidth ?? 400) + 'px', ...spineVars }"
    >
      <!-- Spine -->
      <div class="book-spine">
        <div v-if="canEditAlbum && !isVoyageConsultPage" class="spine-edit-btn" @click.stop="openSpineModal">
          <v-icon :icon="mdiPalette" size="14" color="white" />
        </div>
      </div>

      <!-- Corps du livre -->
      <div class="book-body">
        <div class="book-page3" />

        <!-- Réglages de l'album : actions en arc vers le bas (libellés cliquables), comme le bouton de
             réglages de la page de l'album. Carte au premier plan tant que l'arc est ouvert. -->
        <div v-if="!isVoyageConsultPage && settingsActions.length" class="voyage-card__settings">
          <ArcActionMenu
            :actions="settingsActions"
            direction="down"
            :anchor-size="34"
            teleport-scrim
            @update:open="settingsOpen = $event"
          >
            <template #activator="{ open: isOpen, toggle }">
              <button
                type="button"
                class="voyage-card__settings-btn"
                :class="{ 'voyage-card__settings-btn--open': isOpen }"
                :aria-label="isOpen ? 'Fermer les réglages' : 'Réglages de l\'album'"
                :aria-expanded="isOpen"
                @click.stop="toggle"
              >
                <v-icon :icon="isOpen ? mdiClose : mdiCog" size="18" />
              </button>
            </template>
          </ArcActionMenu>
        </div>

        <v-card
          class="voyage-card d-flex flex-column"
          :class="{ border: !isVoyageConsultPage }"
          :style="props.minHeight ? { minHeight: props.minHeight + 'px' } : {}"
        >
          <!-- Hero image avec overlay -->
          <div v-if="!props.hidePicture" class="voyage-card__hero" :style="{ height: (props.imageHeight ?? 220) + 'px' }">
            <v-img
              :src="imageSrc"
              cover
              height="100%"
              class="voyage-card__img"
              eager
              @load="emit('image-settled')"
              @error="handleImageError"
            />
            <div class="voyage-card__overlay">
              <!-- Pays en haut à gauche -->
              <v-chip size="x-small" color="white" variant="elevated" class="voyage-card__country font-weight-semiBold">
                {{ props.cardInfos.countries.join(', ') }}
              </v-chip>
              <!-- Titre + dates en bas -->
              <div class="voyage-card__overlay-bottom">
                <div class="d-flex align-center flex-wrap ga-2">
                  <BaseTypography
                    :text="props.cardInfos.title"
                    :variant="ITypographyVariant.h3"
                    text-color="white"
                    class="font-weight-bold voyage-card__title"
                  />
                  <v-chip
                    size="small"
                    variant="text"
                    :color="visibilityBadge.color"
                    class="voyage-card__visibility-badge font-weight-semiBold flex-shrink-0"
                  >
                    <v-icon :icon="visibilityBadge.icon" size="14" start />
                    {{ visibilityBadge.label }}
                  </v-chip>
                  <v-chip
                    v-if="props.cardInfos.isShared"
                    size="small"
                    variant="text"
                    color="white"
                    class="voyage-card__visibility-badge font-weight-semiBold flex-shrink-0"
                  >
                    <v-icon :icon="mdiAccountMultipleOutline" size="14" start />
                    Partagé
                  </v-chip>
                </div>
                <BaseTypography
                  :text="getDatesRange()"
                  :variant="ITypographyVariant.body2"
                  text-color="white"
                  class="voyage-card__dates"
                />
              </div>
            </div>
            <!-- Contenu posé par-dessus la couverture par la page appelante (ex. changement de couverture
                 sur le détail d'un album, VoyageConsultActionBar.vue). -->
            <slot name="hero-overlay" />
          </div>

          <!-- Corps -->
          <div class="pa-3 flex-grow-1 d-flex flex-column ga-2">
            <!-- Lieux (limités aux 3 premiers) -->
            <div v-if="props.cardInfos.locations?.length" class="d-flex flex-wrap align-center" style="gap: 4px 4px">
              <v-chip
                v-for="loc in visibleLocations"
                :key="loc"
                size="small"
                color="primary"
                variant="tonal"
                class="font-weight-semiBold mr-1"
              >
                {{ loc }}
              </v-chip>
              <BaseTypography
                v-if="hasMoreLocations"
                text="..."
                :variant="ITypographyVariant.body2"
                class="text-medium-emphasis"
              />
            </div>

            <!-- Thèmes : icônes seules (5 au plus), nom en infobulle — au survol sur PC, au toucher sur
                 mobile (refermée au bout de quelques secondes ou en touchant un autre thème). -->
            <div v-if="props.cardInfos.tags?.length" class="voyage-card__tags">
              <v-tooltip
                v-for="tagValue in props.cardInfos.tags"
                :key="tagValue"
                :model-value="openTag === tagValue"
                :open-on-hover="false"
                :open-on-click="false"
                :open-on-focus="false"
                location="top"
                :text="tagLabel(tagValue)"
              >
                <template #activator="{ props: tooltipProps }">
                  <button
                    v-bind="tooltipProps"
                    type="button"
                    class="voyage-card__tag"
                    :class="{ 'voyage-card__tag--active': openTag === tagValue }"
                    :aria-label="tagLabel(tagValue)"
                    @mouseenter="!mobile && (openTag = tagValue)"
                    @mouseleave="!mobile && openTag === tagValue && (openTag = null)"
                    @click.stop="mobile && toggleTag(tagValue)"
                  >
                    <v-icon :icon="getInterestByValue(tagValue)?.icon ?? mdiTagOutline" size="16" />
                  </button>
                </template>
              </v-tooltip>
            </div>

            <!-- Résumé (tronqué à 100 caractères) -->
            <div v-if="props.cardInfos.resume && !isVoyageConsultPage" class="mt-auto">
              <v-divider class="mb-2" />
              <BaseTypography :text="truncatedResume" :variant="ITypographyVariant.body2" class="text-grey-darken-2" />
            </div>
          </div>

          <!-- Actions -->
          <div class="pa-3 pt-0 d-flex flex-column ga-2">
            <v-btn
              v-if="!isVoyageConsultPage"
              :color="localSpineColor || 'primary'"
              variant="flat"
              block
              rounded="lg"
              @click="goToVoyagePage"
            >
              <span class="d-flex align-center ga-2">
                <BaseTypography
                  text="Ouvrir l'album"
                  :variant="ITypographyVariant.body2"
                  text-color="white"
                  class="font-weight-semiBold"
                />
                <BaseTypography
                  v-if="props.cardInfos.photoCount !== undefined"
                  :text="`(${photoCountLabel})`"
                  :variant="ITypographyVariant.body2"
                  text-color="white"
                  class="opacity-80"
                />
              </span>
            </v-btn>

            <BookOpenOverlay
              v-if="showBookOverlay"
              :picture="imageSrc"
              :title="props.cardInfos.title"
              :country="props.cardInfos.countries.join(', ')"
              :dates="getDatesRange()"
              :spine-color="localSpineColor"
              @done="onBookAnimationDone"
            />

            <BaseBtnPrimary
              v-if="isVoyageConsultPage && authStore.isAuthenticated"
              class="justify-center"
              :color="localSpineColor || 'primary'"
              :prepend-icon="mdiKeyboardReturn"
              text="Retourner à la liste des albums"
              @click="goToVoyagesList()"
            />
          </div>
        </v-card>
      </div>
      <!-- book-body -->
    </div>
    <!-- book-wrapper -->
  </v-theme-provider>
</template>

<script setup lang="ts">
import noPhotoImg from '@/assets/images/no-photo.png'
import BookOpenOverlay from './BookOpenOverlay.vue'
import ModalDeleteVoyage from './ModalDeleteVoyage.vue'
import ArcActionMenu, { type IArcAction } from '@/components/app/ArcActionMenu.vue'
import ModalConfirmAlbumZip from '@/views/voyagePage/components/ModalConfirmAlbumZip.vue'
import ModalDuplicateVoyage from '@/views/voyagePage/components/ModalDuplicateVoyage.vue'
import ModalShareAlbum from '@/views/voyagePage/components/ModalShareAlbum.vue'
import ModalEditVoyage from '@/views/voyagePage/components/ModalEditVoyage.vue'
import ModalSpineCustomizer from './ModalSpineCustomizer.vue'
import { SPINE_PATTERNS } from '../constants/spinePatterns'
import { getInterestByValue } from '@/constants/photographyInterests'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiClose,
  mdiCog,
  mdiContentDuplicate,
  mdiDownloadOutline,
  mdiShareVariantOutline,
  mdiTrashCanOutline,
  mdiKeyboardReturn,
  mdiLockOpenOutline,
  mdiLockOpenVariantOutline,
  mdiLockOutline,
  mdiAccountMultipleOutline,
  mdiPalette,
  mdiPencil,
  mdiTagOutline
} from '@mdi/js'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { useRoute } from 'vue-router'
import type { IVoyage } from '../interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

interface IProps {
  cardInfos?: IVoyage
  hidePicture?: boolean
  imageHeight?: number
  maxWidth?: number
  minHeight?: number
  // Renseigné par les pages appelantes qui connaissent déjà le profil consulté (liste d'albums,
  // derniers albums du profil) — la liste n'étant pas jointe avec `users`, `cardInfos.ownerUsername`
  // n'est disponible qu'au détail d'un album, jamais ici. Défaut à `false` : sans indication
  // explicite du contraire, on ne montre pas les actions de gestion (tranche personnalisable,
  // suppression) sur une carte qui n'appartient pas forcément au visiteur connecté.
  isOwnProfile?: boolean
}

const emit = defineEmits<{ 'image-settled': []; 'voyage-updated': [voyage: IVoyage] }>()

const props = withDefaults(defineProps<IProps>(), {
  cardInfos: () => ({
    id: 0,
    folder: 'Dossier',
    title: 'Titre',
    picture: 'Photo',
    resume: 'Résumé',
    countries: ['France'],
    locations: [],
    startDate: '',
    endDate: '',
    tags: []
  })
})

const { setSelectedVoyage } = useFilterVoyagesStore()
const { open } = useModalStore()
const route = useRoute()
const authStore = useAuthStore()
// Personnaliser la tranche (couleur/motif) est une édition : réservée au seul propriétaire, même
// un admin ne doit pas pouvoir la modifier à sa place — `isAuthenticated` seul ne suffit pas non
// plus, n'importe quel visiteur connecté verrait sinon cette action sur les albums de tout le monde.
// Album partagé affiché sur le profil d'un membre : la gestion reste au créateur.
const isAlbumCreator = computed(
  () => !props.cardInfos.ownerUsername || props.cardInfos.ownerUsername === authStore.currentUsername
)
const canEditAlbum = computed(() => !!props.isOwnProfile && isAlbumCreator.value)
// Supprimer reste une action de modération : propriétaire OU admin, cohérent avec canMutate()
// côté backend pour cette même action (contrairement à canEditAlbum ci-dessus, qui n'a pas
// d'équivalent bypass admin backend — voir isOwner() dans ownership.ts).
const canDeleteAlbum = computed(() => authStore.isAdmin || (!!props.isOwnProfile && isAlbumCreator.value))

const isVoyageConsultPage = computed(() => route.name === RouteName.VOYAGE_CONSULT)

const localSpineColor = ref<string | undefined>(props.cardInfos.spineColor)
const localSpinePattern = ref<string | undefined>(props.cardInfos.spinePattern)

watch(
  () => props.cardInfos.spineColor,
  (v) => {
    localSpineColor.value = v
  }
)
watch(
  () => props.cardInfos.spinePattern,
  (v) => {
    localSpinePattern.value = v
  }
)

const spineVars = computed(() => {
  const pattern = SPINE_PATTERNS.find((p) => p.key === localSpinePattern.value)
  return {
    '--spine-color': localSpineColor.value || 'rgb(var(--v-theme-primary))',
    '--spine-pattern': pattern?.backgroundImage || 'none',
    '--spine-bg-size': pattern?.backgroundSize || 'auto'
  }
})

const openSpineModal = () => {
  open({
    component: ModalSpineCustomizer,
    componentProps: {
      voyage: { ...props.cardInfos, spineColor: localSpineColor.value, spinePattern: localSpinePattern.value },
      onUpdated: (updatedVoyage: IVoyage) => {
        localSpineColor.value = updatedVoyage.spineColor
        localSpinePattern.value = updatedVoyage.spinePattern
        emit('voyage-updated', updatedVoyage)
      }
    }
  })
}

const openDeleteModal = () => {
  open({
    component: ModalDeleteVoyage,
    componentProps: {
      voyageId: props.cardInfos.id,
      voyageTitle: props.cardInfos.title,
      folder: props.cardInfos.folder
    }
  })
}

// Réglages de la carte : propriétaire → toutes les actions ; admin (modération) → supprimer seulement.
const settingsOpen = ref(false)
const openDuplicateModal = () => {
  open({
    component: ModalDuplicateVoyage,
    componentProps: {
      voyage: props.cardInfos,
      photoCount: props.cardInfos.photoCount ?? 0,
      onDuplicated: (voyage: IVoyage) => router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: voyage.folder } })
    }
  })
}
const settingsActions = computed<IArcAction[]>(() => {
  const actions: IArcAction[] = []
  if (canEditAlbum.value) {
    actions.push({ key: 'edit', label: "Modifier les infos de l'album", icon: mdiPencil, onClick: openEditModal })
    actions.push({ key: 'duplicate', label: "Dupliquer l'album", icon: mdiContentDuplicate, onClick: openDuplicateModal })
    actions.push({
      key: 'share',
      label: "Partager l'album",
      icon: mdiShareVariantOutline,
      onClick: () => open({ component: ModalShareAlbum, componentProps: { voyage: props.cardInfos } })
    })
    if (props.cardInfos.photoCount) {
      actions.push({
        key: 'download',
        label: "Télécharger l'album",
        icon: mdiDownloadOutline,
        onClick: () => open({ component: ModalConfirmAlbumZip, componentProps: { voyage: props.cardInfos } })
      })
    }
  }
  if (canDeleteAlbum.value) {
    actions.push({ key: 'delete', label: "Supprimer l'album", icon: mdiTrashCanOutline, danger: true, onClick: openDeleteModal })
  }
  return actions
})

// Même modal que "Modifier les informations de l'album" depuis le détail (VoyageConsultPage.vue) —
// accessible aussi directement depuis la carte, sans avoir à ouvrir l'album.
const openEditModal = () => {
  open({
    component: ModalEditVoyage,
    componentProps: {
      voyage: props.cardInfos,
      onModified: (updated: IVoyage) => emit('voyage-updated', updated)
    }
  })
}

const imageFailed = ref<boolean>(false)
const showBookOverlay = ref<boolean>(false)

const imageSrc = computed(() => {
  if (imageFailed.value || !props.cardInfos.picture || props.cardInfos.picture === 'Photo') {
    return noPhotoImg
  }
  return props.cardInfos.picture
})

const photoCountLabel = computed(() => {
  const count = props.cardInfos.photoCount ?? 0
  return `${count} ${count === 1 ? 'photo' : 'photos'}`
})

// 'friends' (palier retiré, cf. ownership.ts côté backend) n'a jamais de badge dédié ici —
// retombe sur "Public" comme le reste de l'app le traite silencieusement en lecture.
const VISIBILITY_BADGES = {
  public: { icon: mdiLockOpenVariantOutline, color: 'success', label: 'Public' },
  followers: { icon: mdiLockOpenOutline, color: 'warning', label: 'Abonnés seulement' },
  private: { icon: mdiLockOutline, color: 'error', label: 'Privé' }
} as const

const visibilityBadge = computed(
  () => VISIBILITY_BADGES[props.cardInfos.visibility as keyof typeof VISIBILITY_BADGES] ?? VISIBILITY_BADGES.public
)

const CARD_PREVIEW_LIMIT = 3
const RESUME_PREVIEW_LENGTH = 100

const visibleLocations = computed(() => (props.cardInfos.locations ?? []).slice(0, CARD_PREVIEW_LIMIT))
const hasMoreLocations = computed(() => (props.cardInfos.locations?.length ?? 0) > CARD_PREVIEW_LIMIT)

// Infobulle du thème : survol (PC) ou toucher (mobile, refermée après 2,5 s).
const { mobile } = useDisplay()
const openTag = ref<string | null>(null)
let tagTimer: ReturnType<typeof setTimeout> | undefined
const tagLabel = (value: string) => getInterestByValue(value)?.label ?? value
const toggleTag = (value: string) => {
  clearTimeout(tagTimer)
  openTag.value = openTag.value === value ? null : value
  if (openTag.value) tagTimer = setTimeout(() => (openTag.value = null), 2500)
}
onBeforeUnmount(() => clearTimeout(tagTimer))

const truncatedResume = computed(() => {
  const resume = props.cardInfos.resume ?? ''
  return resume.length > RESUME_PREVIEW_LENGTH ? `${resume.slice(0, RESUME_PREVIEW_LENGTH)}...` : resume
})

const getDatesRange = () => {
  const startDate = formatPhotoDate(props.cardInfos.startDate)
  const endDate = formatPhotoDate(props.cardInfos.endDate)
  return startDate === endDate ? startDate : startDate + ' — ' + endDate
}

const goToVoyagePage = () => {
  setSelectedVoyage(props.cardInfos)
  showBookOverlay.value = true
}

const onBookAnimationDone = async () => {
  showBookOverlay.value = false
  await router.push({
    name: RouteName.VOYAGE_CONSULT,
    params: { folder: props.cardInfos.folder }
  })
}

const goToVoyagesList = async () => {
  // La route de consultation d'un album (/album/:folder) ne porte pas de paramètre username —
  // contrairement aux autres pages où ce bouton pourrait apparaître. Le nom d'utilisateur à cibler
  // vient donc du propriétaire de l'album consulté, avec repli sur l'utilisateur courant.
  const username = props.cardInfos.ownerUsername ?? authStore.currentUsername
  if (!username) return
  await router.push({
    name: RouteName.VOYAGES,
    params: { username }
  })
}

const handleImageError = () => {
  imageFailed.value = true
  emit('image-settled')
}
</script>

<style scoped>
/* ── Wrapper livre ─────────────────────────────── */
.book-wrapper {
  display: flex;
  align-items: stretch;
  filter: drop-shadow(3px 6px 14px rgba(0, 0, 0, 0.18));
  transition:
    transform 0.2s ease,
    filter 0.2s ease;
  padding-right: 18px;
  padding-bottom: 18px;
}

.book-wrapper:hover {
  transform: translateY(-3px);
  filter: drop-shadow(5px 10px 22px rgba(0, 0, 0, 0.28));
}

/* ── Tranche / spine ───────────────────────────── */
.book-spine {
  width: 22px;
  flex-shrink: 0;
  border-radius: 6px 0 0 0;
  background-color: var(--spine-color, rgb(var(--v-theme-primary)));
  background-image: var(--spine-pattern, none), linear-gradient(to right, rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0.08));
  background-size: var(--spine-bg-size, auto), auto;
  background-repeat: repeat, no-repeat;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.55);
  position: relative;
  z-index: 2;
}

.book-spine::after {
  content: '';
  position: absolute;
  bottom: -18px;
  left: 0;
  right: 0;
  height: 18px;
  border-radius: 0 0 0 6px;
  background-color: var(--spine-color, rgb(var(--v-theme-primary)));
  background-image: linear-gradient(to right, rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0.4));
  z-index: 2;
}

.spine-edit-btn {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  opacity: 0;
  transition: opacity 0.2s;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 50%;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.book-wrapper:hover .spine-edit-btn {
  opacity: 1;
}

/* ── Corps ─────────────────────────────────────── */
.book-body {
  flex: 1;
  position: relative;
  min-width: 0;
}

/* Page 1 — la plus éloignée */
.book-body::after {
  content: '';
  position: absolute;
  top: 18px;
  left: 0;
  right: -18px;
  bottom: -18px;
  background: #bfb89e;
  border-radius: 0 6px 6px 0;
  border-left: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  border-right: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  border-bottom: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  z-index: 0;
}

/* Page 2 — milieu */
.book-body::before {
  content: '';
  position: absolute;
  top: 10px;
  left: 0;
  right: -11px;
  bottom: -11px;
  background: #d4ccb0;
  border-radius: 0 6px 6px 0;
  border-left: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  z-index: 1;
}

/* Page 3 — juste derrière la couverture */
.book-page3 {
  position: absolute;
  top: 4px;
  left: 0;
  right: -5px;
  bottom: -5px;
  background: #e6e0ca;
  border-radius: 0 6px 6px 0;
  border-left: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary)));
  z-index: 1;
}

/* ── Couverture (v-card) ───────────────────────── */
.voyage-card__tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.voyage-card__tag {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid rgba(var(--v-theme-primary), 0.5);
  border-radius: 50%;
  background: none;
  color: rgb(var(--v-theme-primary));
  cursor: default;
  transition:
    background 0.15s ease,
    color 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.voyage-card__tag:hover,
.voyage-card__tag--active {
  background: rgb(var(--v-theme-primary));
  color: #fff;
}

.voyage-card {
  position: relative;
  z-index: 2;
  border-radius: 0 10px 10px 0 !important;
  overflow: hidden;
  border: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary))) !important;
  background-color: #ffffff !important;
}

/* Bouton réglages caché au repos : révélé au survol de la carte (PC) ou quand on la touche (mobile,
   via l'état :hover que le navigateur pose sur la carte touchée — même règle que l'ancien duo
   Modifier / Supprimer). Tant qu'il est caché, il ne capte pas l'appui (pas d'ouverture par
   mégarde). Reste affiché tant que l'arc est ouvert ou au clavier. */
.voyage-card__settings {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 10;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s;
}

.book-wrapper:hover .voyage-card__settings,
.book-wrapper:focus-within .voyage-card__settings,
.book-wrapper--menu-open .voyage-card__settings {
  opacity: 1;
  pointer-events: auto;
}

.voyage-card__settings-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #fff;
  color: rgb(var(--v-theme-primary));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.voyage-card__settings-btn--open {
  background: rgb(var(--v-theme-primary));
  color: #fff;
}

/* Arc ouvert : la carte passe devant le voile (z 1001) et les cartes voisines, sans l'effet de
   survol (une transformation déplacerait l'arc). */
.book-wrapper--menu-open {
  position: relative;
  z-index: 1002;
  transform: none !important;
}

.voyage-card__hero {
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
  border-radius: 0 10px 0 0;
}

.voyage-card__img {
  border-radius: 0;
}

.voyage-card__overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.1) 0%, rgba(0, 0, 0, 0) 40%, rgba(0, 0, 0, 0.65) 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px 12px;
}

.voyage-card__country {
  align-self: flex-start;
  font-size: 0.65rem !important;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.voyage-card__overlay-bottom {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.voyage-card__title {
  line-height: 1.2 !important;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
}

.voyage-card__dates {
  opacity: 0.9;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}

/* Fond gris translucide fixe, quelle que soit la couleur du texte (vert/orange/rouge selon la
   visibilité) — le v-chip `variant="text"` de Vuetify n'a aucun fond par défaut, seule cette
   couche grise assure la lisibilité par-dessus une photo de couverture claire ou sombre. */
.voyage-card__visibility-badge {
  background: rgba(60, 60, 60, 0.8) !important;
}
</style>
