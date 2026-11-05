<template>
  <!-- `<v-theme-provider theme="lightTheme">` (pas juste une classe CSS) : cette carte a un fond
       blanc fixe (.voyage-card, "#ffffff !important") quel que soit le thème de l'appli, mais son
       texte suit lui le thème global — en mode sombre il devient clair (pensé pour un fond sombre),
       quasi invisible ici. Un simple `class="v-theme--lightTheme"` ne suffit PAS : chaque composant
       Vuetify imbriqué (v-card, v-chip, v-btn...) applique SA PROPRE classe de thème sur lui-même en
       lisant le contexte de thème ambiant (injecté), ce qui réécrase silencieusement n'importe quelle
       classe posée plus haut dans le DOM. `<v-theme-provider>` remplace ce contexte injecté pour tous
       les descendants (demande explicite : "laisse comme si c'était en mode clair"). -->
  <v-theme-provider v-if="isBookStyle" theme="lightTheme">
    <!-- Wrapper livre -->
    <div
      class="book-wrapper mx-auto"
      :class="['book--' + cardStyle, { 'book-wrapper--menu-open': settingsOpen }]"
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

        <!-- Décors propres à chaque design de livre (cf. constants/albumCardStyles.ts). -->
        <template v-if="cardStyle === 'elastic'">
          <div class="book-deco book-deco--elastic" />
          <div class="book-deco book-deco--ribbon" />
        </template>
        <template v-else-if="cardStyle === 'antique'">
          <div class="book-deco book-deco--corner book-deco--corner-tr" />
          <div class="book-deco book-deco--corner book-deco--corner-br" />
          <div class="book-deco book-deco--clasp" />
        </template>
        <div v-else-if="cardStyle === 'spiral'" class="book-deco book-deco--holes" />
        <template v-else-if="cardStyle === 'kraft'">
          <div class="book-deco book-deco--twine" />
          <svg class="book-deco book-deco--knot" viewBox="0 0 40 28" aria-hidden="true">
            <path d="M20 14 C12 2 2 4 4 12 C6 19 14 17 20 14 Z M20 14 C28 2 38 4 36 12 C34 19 26 17 20 14 Z" />
            <path d="M19 15 L13 27 M21 15 L27 27" fill="none" />
            <circle cx="20" cy="14" r="3" />
          </svg>
        </template>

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
              <!-- Kraft : tampon de la poste (pays + année) à la place de l'étiquette pays. -->
              <div v-if="cardStyle === 'kraft'" class="voyage-card__postmark">
                <span class="voyage-card__postmark-country">{{ props.cardInfos.countries[0] }}</span>
                <span v-if="startYear" class="voyage-card__postmark-year">{{ startYear }}</span>
              </div>
              <v-chip v-else size="x-small" color="white" variant="elevated" class="voyage-card__country font-weight-semiBold">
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
              :card-style="cardStyle"
              @done="onBookAnimationDone"
            />

            <BaseBtnPrimary
              v-if="isVoyageConsultPage && authStore.isAuthenticated"
              class="justify-center"
              :color="localSpineColor || 'primary'"
              :prepend-icon="mdiKeyboardReturn"
              text="Retour à la bibliothèque"
              @click="goToVoyagesList()"
            />
          </div>
        </v-card>
      </div>
      <!-- book-body -->
    </div>
    <!-- book-wrapper -->
  </v-theme-provider>

  <!-- Autres styles (polaroïd, carte postale, carnet, magazine, épuré) : suivent le thème de
       l'appli (le style Épuré pose son texte directement sur le fond de la page). -->
  <div
    v-else
    class="styled-wrapper mx-auto"
    :class="{ 'styled-wrapper--menu-open': settingsOpen }"
    :style="{ maxWidth: (props.maxWidth ?? 400) + 'px' }"
  >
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

    <AlbumStyledCard
      :voyage="props.cardInfos"
      :style-key="cardStyle as OtherCardStyle"
      :image-src="imageSrc"
      :dates="getDatesRange()"
      :photo-count-label="photoCountLabel"
      :color="localSpineColor || SPINE_COLORS[0]!"
      :visibility="visibilityBadge"
      @open="goToVoyagePage"
      @image-settled="emit('image-settled')"
      @image-error="handleImageError"
    />
    <BookOpenOverlay
      v-if="showBookOverlay"
      :picture="imageSrc"
      :title="props.cardInfos.title"
      :country="props.cardInfos.countries.join(', ')"
      :dates="getDatesRange()"
      :spine-color="localSpineColor"
      :card-style="cardStyle"
      @done="onBookAnimationDone"
    />
  </div>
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
import { SPINE_COLORS } from '../constants/spinePatterns'
import { SPINE_PATTERNS } from '../constants/spinePatterns'
import { isBookCardStyle, resolveAlbumCardStyle, type OtherCardStyle } from '../constants/albumCardStyles'
import AlbumStyledCard from './AlbumStyledCard.vue'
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

const emit = defineEmits<{ 'image-settled': []; 'voyage-updated': [voyage: IVoyage]; 'voyage-deleted': [id: number] }>()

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
const localCardStyle = ref<string | undefined>(props.cardInfos.cardStyle)
const cardStyle = computed(() => resolveAlbumCardStyle(localCardStyle.value))
const isBookStyle = computed(() => isBookCardStyle(cardStyle.value))
watch(
  () => props.cardInfos.cardStyle,
  (v) => {
    localCardStyle.value = v
  }
)
// Année de début (tampon du design Kraft).
const startYear = computed(() => /(\d{4})/.exec(props.cardInfos.startDate ?? '')?.[1] ?? '')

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
      voyage: { ...props.cardInfos, spineColor: localSpineColor.value, spinePattern: localSpinePattern.value, cardStyle: localCardStyle.value },
      onUpdated: (updatedVoyage: IVoyage) => {
        localSpineColor.value = updatedVoyage.spineColor
        localSpinePattern.value = updatedVoyage.spinePattern
        localCardStyle.value = updatedVoyage.cardStyle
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
      folder: props.cardInfos.folder,
      // Retiré tout de suite de la liste qui l'affiche (sans attendre son rechargement).
      onDeleted: () => emit('voyage-deleted', props.cardInfos.id)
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
    actions.push({ key: 'customize', label: "Personnaliser l'album", icon: mdiPalette, onClick: openSpineModal })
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
  // Miniature (720 px) si elle est prête : 5 à 10 fois plus légère que la couverture d'origine.
  return props.cardInfos.coverThumb ?? props.cardInfos.picture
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

// Livres et carnet de voyage : animation d'ouverture du livre avant d'arriver sur l'album ; les
// autres styles (polaroïd, carte postale…) ouvrent l'album directement.
const goToVoyagePage = () => {
  setSelectedVoyage(props.cardInfos)
  if (isBookStyle.value || cardStyle.value === 'travelbook') showBookOverlay.value = true
  else onBookAnimationDone()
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
  filter: drop-shadow(3px 6px 14px rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)));
  transition:
    transform 0.2s ease,
    filter 0.2s ease;
  padding-right: 18px;
  padding-bottom: 18px;
}

.book-wrapper:hover {
  transform: translateY(-3px);
  filter: drop-shadow(5px 10px 22px rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)));
}

/* ── Tranche / spine ───────────────────────────── */
.book-spine {
  width: 22px;
  flex-shrink: 0;
  border-radius: var(--pm-radius-sm) 0 0 0;
  background-color: var(--spine-color, rgb(var(--v-theme-primary)));
  background-image: var(--spine-pattern, none), linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-8)));
  background-size: var(--spine-bg-size, auto), auto;
  background-repeat: repeat, no-repeat;
  box-shadow: var(--pm-shadow-strong);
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
  border-radius: 0 0 0 var(--pm-radius-sm);
  background-color: var(--spine-color, rgb(var(--v-theme-primary)));
  background-image: linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));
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
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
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
  background: rgb(var(--v-theme-pmTan));
  border-radius: 0 var(--pm-radius-sm) var(--pm-radius-sm) 0;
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
  background: rgb(var(--v-theme-pmTan));
  border-radius: 0 var(--pm-radius-sm) var(--pm-radius-sm) 0;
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
  background: rgb(var(--v-theme-pmCream));
  border-radius: 0 var(--pm-radius-sm) var(--pm-radius-sm) 0;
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
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-50));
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
  color: rgb(var(--v-theme-pmWhite));
}

.voyage-card {
  position: relative;
  z-index: 2;
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0 !important;
  overflow: hidden;
  border: 1.5px solid var(--spine-color, rgb(var(--v-theme-primary))) !important;
  background-color: rgb(var(--v-theme-pmWhite)) !important;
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
.book-wrapper--menu-open .voyage-card__settings,
.styled-wrapper:hover .voyage-card__settings,
.styled-wrapper:focus-within .voyage-card__settings,
.styled-wrapper--menu-open .voyage-card__settings {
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
  background: rgb(var(--v-theme-pmWhite));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-md);
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.voyage-card__settings-btn--open {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

/* Arc ouvert : la carte passe devant le voile (z 1001) et les cartes voisines, sans l'effet de
   survol (une transformation déplacerait l'arc). */
.styled-wrapper {
  position: relative;
  /* Pas de marge en haut : le haut de la carte s'aligne sur celui des livres de la même ligne (le
     scotch du polaroïd dépasse simplement dans l'espace entre deux lignes). En bas, la même place
     que les pages du livre (18px) ; sur les côtés, de quoi laisser respirer l'ombre. */
  padding: 0 8px 18px;
}

.styled-wrapper .voyage-card__settings {
  top: 10px;
  right: 18px;
}

.styled-wrapper--menu-open {
  z-index: 1002;
}

.book-wrapper--menu-open {
  position: relative;
  z-index: 1002;
  transform: none !important;
}

.voyage-card__hero {
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
  border-radius: 0 var(--pm-radius-md) 0 0;
}

.voyage-card__img {
  border-radius: 0;
}

.voyage-card__overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)) 0%, rgba(var(--v-theme-pmBlack), 0) 40%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)) 100%);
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
  text-shadow: 0 1px 4px rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.voyage-card__dates {
  opacity: var(--pm-alpha-90);
  text-shadow: 0 1px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
}

/* Fond gris translucide fixe, quelle que soit la couleur du texte (vert/orange/rouge selon la
   visibilité) — le v-chip `variant="text"` de Vuetify n'a aucun fond par défaut, seule cette
   couche grise assure la lisibilité par-dessus une photo de couverture claire ou sombre. */
.voyage-card__visibility-badge {
  background: rgba(var(--v-theme-pmGraphite), var(--pm-alpha-75)) !important;
}

/* ══ Designs de livre (constants/albumCardStyles.ts) ══════════════════════════════════════════════
   Chaque design repose sur la même structure (tranche, pages, couverture = v-card) : il en change
   les matières (textures en SVG / dégradés) et ajoute ses décors (.book-deco). La couleur choisie
   (--spine-color) teinte la matière principale. Couverture « encadrée » : bordure épaisse texturée
   (fond en border-box) autour du contenu blanc (padding-box). */
.book-wrapper {
  /* Grain : petite image toute prête (un filtre SVG de bruit était recalculé pour chaque carte, coûteux au défilement). */
  --grain: url('@/assets/images/grain.png');
  --linen: repeating-linear-gradient(0deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-8)) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(90deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)) 0 1px, transparent 1px 3px);
  --brass: linear-gradient(135deg, rgb(var(--v-theme-pmHoney)) 0%, rgb(var(--v-theme-pmGold)) 38%, rgb(var(--v-theme-pmBronze)) 62%, rgb(var(--v-theme-pmGoldLight)) 100%);
}

.book-deco {
  position: absolute;
  pointer-events: none;
}

/* ── Cuir cousu ── */
.book--leather .book-spine,
.book--leather .book-spine::after {
  background-image: var(--grain), linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)));
  background-size: 140px 140px, auto;
}

.book--leather .book-spine::before {
  content: '';
  position: absolute;
  top: 8px;
  bottom: -10px;
  right: 5px;
  border-right: 1.5px dashed rgba(var(--v-theme-pmCream), var(--pm-alpha-75));
  z-index: 3;
}

.book--leather .voyage-card {
  border: 8px solid transparent !important;
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0 !important;
  background:
    linear-gradient(rgb(var(--v-theme-pmWhite)), rgb(var(--v-theme-pmWhite))) padding-box,
    var(--grain) border-box,
    linear-gradient(160deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-25))) border-box,
    var(--spine-color) border-box !important;
  /* Coutures : contour pointillé au milieu de la bordure (outline : jamais rogné par overflow). */
  outline: 1.5px dashed rgba(var(--v-theme-pmCream), var(--pm-alpha-75));
  outline-offset: -5px;
}

.book--leather .voyage-card__hero {
  border-radius: 0 var(--pm-radius-xs) 0 0;
}

/* ── Carnet à élastique ── */
.book--elastic .book-spine {
  width: 14px;
  border-radius: var(--pm-radius-lg) 0 0 0;
  background-image: var(--grain), linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-4)));
}

.book--elastic .book-spine::after {
  border-radius: 0 0 0 var(--pm-radius-lg);
  background-image: var(--grain), linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));
}

.book--elastic .voyage-card {
  border: 7px solid transparent !important;
  border-radius: 0 var(--pm-radius-lg) var(--pm-radius-lg) 0 !important;
  background:
    linear-gradient(rgb(var(--v-theme-pmWhite)), rgb(var(--v-theme-pmWhite))) padding-box,
    var(--grain) border-box,
    var(--spine-color) border-box !important;
}

.book--elastic .voyage-card__hero {
  border-radius: 0 var(--pm-radius-md) 0 0;
}

.book--elastic .book-body::before,
.book--elastic .book-body::after,
.book--elastic .book-page3 {
  border-radius: 0 var(--pm-radius-lg) var(--pm-radius-lg) 0;
  background: rgb(var(--v-theme-pmParchment));
}

.book--elastic .voyage-card__settings {
  right: 40px;
}

.book-deco--elastic {
  top: -5px;
  bottom: -5px;
  right: 20px;
  width: 11px;
  z-index: 4;
  border-radius: var(--pm-radius-xs);
  background:
    linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)), rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)) 45%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35))),
    repeating-linear-gradient(to bottom, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)) 0 2px, transparent 2px 4px),
    color-mix(in srgb, var(--spine-color) 45%, rgb(var(--v-theme-pmBlack)));
  box-shadow:
    var(--pm-shadow-strong);
}

.book-deco--ribbon {
  top: calc(100% - 6px);
  left: 36px;
  width: 13px;
  height: 36px;
  z-index: 1;
  background: linear-gradient(to right, rgb(var(--v-theme-pmOchre)), rgb(var(--v-theme-pmGoldLight)) 50%, rgb(var(--v-theme-pmOchre)));
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%);
}

/* ── Livre ancien ── */
.book--antique .book-spine {
  width: 26px;
  background-image:
    repeating-linear-gradient(to bottom, transparent 0 42px, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) 42px 44px, rgba(var(--v-theme-pmWhite), var(--pm-alpha-25)) 44px 48px, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) 48px 50px),
    linear-gradient(to right, transparent 3px, rgba(var(--v-theme-pmGoldLight), var(--pm-alpha-90)) 3px 4px, transparent 4px calc(100% - 4px), rgba(var(--v-theme-pmGoldLight), var(--pm-alpha-90)) calc(100% - 4px) calc(100% - 3px), transparent 0),
    var(--grain),
    linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)));
  background-size: auto, auto, 140px 140px, auto;
}

.book--antique .voyage-card {
  border: 7px solid transparent !important;
  border-radius: 0 var(--pm-radius-xs) var(--pm-radius-xs) 0 !important;
  background:
    linear-gradient(rgb(var(--v-theme-pmWhite)), rgb(var(--v-theme-pmWhite))) padding-box,
    var(--grain) border-box,
    linear-gradient(160deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-35))) border-box,
    var(--spine-color) border-box !important;
  /* Filet doré dans la bordure. */
  outline: 1px solid rgba(var(--v-theme-pmGoldLight), var(--pm-alpha-90));
  outline-offset: -4px;
}

.book--antique .voyage-card__hero {
  border-radius: 0;
}

.book--antique .voyage-card__title {
  font-family: Georgia, 'Times New Roman', serif !important;
  letter-spacing: 0.01em;
}

/* Tranche des pages dorée. */
.book--antique .book-page3 {
  background: repeating-linear-gradient(to bottom, rgba(var(--v-theme-pmWhite), var(--pm-alpha-35)) 0 1px, transparent 1px 3px), rgb(var(--v-theme-pmHoney));
}

.book--antique .book-body::before {
  background: repeating-linear-gradient(to bottom, rgba(var(--v-theme-pmWhite), var(--pm-alpha-35)) 0 1px, transparent 1px 3px), rgb(var(--v-theme-pmGoldLight));
}

.book--antique .book-body::after {
  background: repeating-linear-gradient(to bottom, rgba(var(--v-theme-pmWhite), var(--pm-alpha-25)) 0 1px, transparent 1px 3px), rgb(var(--v-theme-pmGold));
}

.book--antique .voyage-card__settings {
  right: 16px;
  top: 16px;
}

.book-deco--corner {
  right: -3px;
  width: 30px;
  height: 30px;
  z-index: 4;
  background: var(--brass);
}

.book-deco--corner-tr {
  top: -3px;
  border-top-right-radius: 6px;
  clip-path: polygon(0 0, 100% 0, 100% 100%);
}

.book-deco--corner-br {
  bottom: -3px;
  border-bottom-right-radius: 6px;
  clip-path: polygon(100% 0, 100% 100%, 0 100%);
}

.book-deco--clasp {
  right: -17px;
  top: calc(50% - 17px);
  width: 30px;
  height: 34px;
  z-index: 4;
  border-radius: var(--pm-radius-xs);
  background: radial-gradient(circle at 70% 50%, rgb(var(--v-theme-pmUmber)) 0 3px, transparent 3.5px), var(--brass);
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-strong);
}

/* ── Carnet à spirale ── */
.book--spiral .book-spine {
  width: 20px;
  border-radius: 0;
  box-shadow: none;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='16'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='%23fafafa'/%3E%3Cstop offset='.45' stop-color='%23b5b5b5'/%3E%3Cstop offset='1' stop-color='%23505050'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='3' y='5.5' width='20' height='5' rx='2.5' fill='url(%23g)'/%3E%3C/svg%3E")
    0 0 / 20px 16px repeat-y;
}

.book--spiral .book-spine::after {
  display: none;
}

.book--spiral .voyage-card {
  border: 1.5px solid rgb(var(--v-theme-pmSilver)) !important;
  border-left: 11px solid var(--spine-color) !important;
  border-radius: 0 var(--pm-radius-sm) var(--pm-radius-sm) 0 !important;
}

.book--spiral .voyage-card__hero {
  border-radius: 0 var(--pm-radius-sm) 0 0;
}

.book--spiral .book-page3,
.book--spiral .book-body::before,
.book--spiral .book-body::after {
  border-color: rgb(var(--v-theme-pmSilver));
}

.book--spiral .book-page3 {
  background: rgb(var(--v-theme-pmWhite));
}

.book--spiral .book-body::before {
  background: rgb(var(--v-theme-pmPaper));
}

.book--spiral .book-body::after {
  background: rgb(var(--v-theme-pmMist));
}

/* Trous de la spirale dans la bande colorée de la couverture (même pas que les anneaux). */
.book-deco--holes {
  top: 0;
  bottom: 0;
  left: 2px;
  width: 7px;
  z-index: 4;
  background: radial-gradient(circle at 50% 50%, rgb(var(--v-theme-pmGraphite)) 0 2.6px, rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)) 3px, transparent 3.6px) 0 0 / 7px 16px repeat-y;
}

/* ── Toile reliée ── */
.book--cloth .book-spine,
.book--cloth .book-spine::after {
  background-image:
    linear-gradient(to bottom, transparent 22px, rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)) 22px 23px, rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)) 23px 25px, transparent 25px calc(100% - 25px), rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)) calc(100% - 25px) calc(100% - 24px), rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)) calc(100% - 24px) calc(100% - 22px), transparent 0),
    var(--linen),
    linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-8)));
}

.book--cloth .voyage-card {
  border: 8px solid transparent !important;
  border-radius: 0 var(--pm-radius-sm) var(--pm-radius-sm) 0 !important;
  background:
    linear-gradient(rgb(var(--v-theme-pmWhite)), rgb(var(--v-theme-pmWhite))) padding-box,
    var(--linen) border-box,
    linear-gradient(160deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-18))) border-box,
    var(--spine-color) border-box !important;
  outline: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-25));
  outline-offset: -3px;
}

.book--cloth .voyage-card__hero {
  border-radius: 0;
}

.book--cloth .book-page3 {
  background: rgb(var(--v-theme-pmPaper));
}

.book--cloth .book-body::before {
  background: rgb(var(--v-theme-pmParchment));
}

.book--cloth .book-body::after {
  background: rgb(var(--v-theme-pmCream));
}

/* ── Kraft & ficelle ── */
.book--kraft {
  --kraft: var(--grain), repeating-linear-gradient(80deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-4)) 0 1px, transparent 1px 7px);
}

.book--kraft .book-spine,
.book--kraft .book-spine::after {
  background-color: rgb(var(--v-theme-pmBronze));
  background-image:
    linear-gradient(to bottom, transparent 16px, var(--spine-color) 16px 36px, transparent 36px),
    var(--grain),
    linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-4)));
  background-size: auto, 140px 140px, auto;
}

.book--kraft .book-spine::after {
  background-image: var(--grain), linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));
}

.book--kraft .voyage-card {
  border: 9px solid transparent !important;
  border-radius: 0 var(--pm-radius-xs) var(--pm-radius-xs) 0 !important;
  background:
    linear-gradient(rgb(var(--v-theme-pmWhite)), rgb(var(--v-theme-pmWhite))) padding-box,
    var(--kraft) border-box,
    rgb(var(--v-theme-pmBronze)) border-box !important;
}

.book--kraft .voyage-card__hero {
  border-radius: 0;
}

.book--kraft .book-page3,
.book--kraft .book-body::before,
.book--kraft .book-body::after {
  border-color: rgb(var(--v-theme-pmBronze));
}

.book--kraft .book-page3 {
  background: rgb(var(--v-theme-pmCream));
}

.book--kraft .book-body::before {
  background: rgb(var(--v-theme-pmCream));
}

.book--kraft .book-body::after {
  background: rgb(var(--v-theme-pmTan));
}

.book--kraft .voyage-card__settings {
  right: 44px;
}

.book-deco--twine {
  top: -6px;
  bottom: -6px;
  right: 30px;
  width: 5px;
  z-index: 4;
  border-radius: var(--pm-radius-xs);
  background: repeating-linear-gradient(160deg, rgb(var(--v-theme-pmTan)) 0 2px, rgb(var(--v-theme-pmBronze)) 2px 4px);
  box-shadow: var(--pm-shadow-strong);
}

.book-deco--knot {
  top: 32%;
  right: 12px;
  width: 41px;
  height: 29px;
  z-index: 5;
  fill: rgb(var(--v-theme-pmTan));
  stroke: rgb(var(--v-theme-pmBronze));
  stroke-width: 1.5;
  stroke-linecap: round;
  filter: drop-shadow(0 1px 1px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));
}

/* Tampon de la poste (pays + année) sur la couverture. */
.voyage-card__postmark {
  align-self: flex-start;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  border: 2px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  outline: 1px dashed rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
  outline-offset: -6px;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  color: rgb(var(--v-theme-pmWhite));
  transform: rotate(-14deg);
  text-shadow: 0 1px 2px rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  line-height: 1.1;
}

.voyage-card__postmark-country {
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.5rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.voyage-card__postmark-year {
  font-size: var(--pm-text-md);
  font-weight: 800;
}
</style>
