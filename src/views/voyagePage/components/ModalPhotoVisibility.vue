<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="photo-visibility">
        <div class="photo-visibility__head">
          <BaseTypography
            :text="
              count > 1
                ? `Visibilité de ${count} ${hasVideo ? 'éléments' : 'photos'}`
                : hasVideo
                  ? 'Visibilité de la vidéo'
                  : 'Visibilité de la photo'
            "
            :variant="ITypographyVariant.h3"
            class="font-weight-bold"
          />
          <button
            type="button"
            class="photo-visibility__close"
            aria-label="Fermer"
            :disabled="isSending"
            @click="close()"
          >
            <v-icon :icon="mdiClose" size="20" />
          </button>
        </div>
        <p class="photo-visibility__hint">
          Qui peut {{ count > 1 ? 'les' : 'la' }} voir dans l'album. Les autres ne {{ count > 1 ? 'les' : 'la' }} voient
          nulle part.
        </p>

        <div class="photo-visibility__options" role="radiogroup" aria-label="Visibilité">
          <button
            v-for="option in PHOTO_VISIBILITY_OPTIONS"
            :key="option.value"
            type="button"
            role="radio"
            class="photo-visibility__option"
            :class="{ 'photo-visibility__option--active': selected === option.value }"
            :style="{ '--option-color': `var(--v-theme-${option.color})` }"
            :aria-checked="selected === option.value"
            :disabled="isSending || !isAllowed(option.value)"
            :title="isAllowed(option.value) ? undefined : albumCeilingNote"
            @click="choose(option.value)"
          >
            <!-- Enregistrement en cours sur ce choix -->
            <v-progress-circular
              v-if="isSending && selected === option.value"
              indeterminate
              size="22"
              width="2"
              class="photo-visibility__icon"
            />
            <v-icon v-else :icon="option.icon" size="22" class="photo-visibility__icon" />
            <span class="photo-visibility__label">{{ option.label }}</span>
            <span class="photo-visibility__desc">{{ option.description }}</span>
          </button>
        </div>

        <!-- Le choix s'enregistre au clic : les avertissements sont donc affichés d'emblée.
             L'album contraint les choix possibles (abonnés : pas de public ; privé : privé seulement). -->
        <p v-if="albumCeilingNote" class="photo-visibility__note">
          <v-icon :icon="mdiInformationOutline" size="14" />
          {{ albumCeilingNote }}
        </p>
        <p v-if="featuredCount" class="photo-visibility__note">
          <v-icon :icon="mdiStarOffOutline" size="14" />
          En abonnés ou privé, {{ featuredCount > 1 ? `${featuredCount} photos quittent` : 'la photo quitte' }} la
          vitrine de votre profil.
        </p>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { groupPhotosByFolder } from '@/composables/photos/photoFolder'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { setPhotosVisibilityEndpoint, type PhotoVisibility } from '@/services/voyageService'
import useModalStore from '@/stores/modalStore'
import { mdiClose, mdiInformationOutline, mdiStarOffOutline } from '@mdi/js'
import { ref } from 'vue'
import { PHOTO_VISIBILITY_OPTIONS } from '../constants/photoVisibility'

// Visibilité d'une ou plusieurs photos d'un album (menu d'une photo, usePhotoActions.ts, ou
// sélection multiple de la grille, VoyageConsultPage.vue). Une seule requête ; `onSaved` reçoit la
// visibilité choisie pour mettre la page à jour. Sans `folder` (« Toutes mes photos ») : photos de
// plusieurs albums possibles, une requête par album.
const props = defineProps<{
  photos: IPhoto[]
  folder?: string
  // Visibilité de l'album (sinon celle renvoyée avec les photos) : contraint les choix possibles
  albumVisibility?: PhotoVisibility
  onSaved: (visibility: PhotoVisibility) => void
}>()

const { close } = useModalStore()
const toast = useToast()

const count = props.photos.length
const hasVideo = props.photos.some((p) => p.type === 'video')
const current = new Set(props.photos.map((p) => p.visibility ?? 'public'))
// Toutes les photos ont déjà la même visibilité : présélectionnée ; sinon rien de coché
const selected = ref<PhotoVisibility | null>(current.size === 1 ? [...current][0]! : null)
const isSending = ref(false)

const featuredCount = props.photos.filter((p) => p.isDisplayedOnHomePage).length

// L'album contraint les choix (même règle que le serveur, lib/photoVisibility.ts) : album abonnés →
// abonnés ou privé ; album privé → privé seulement. Photos de plusieurs albums : le plus restrictif.
const RANK: Record<PhotoVisibility, number> = { public: 0, followers: 1, private: 2 }
const albumVisibility: PhotoVisibility =
  props.albumVisibility ??
  props.photos
    .map((p) => p.albumVisibility ?? 'public')
    .reduce<PhotoVisibility>((most, v) => (RANK[v] > RANK[most] ? v : most), 'public')
const isAllowed = (visibility: PhotoVisibility) => RANK[visibility] >= RANK[albumVisibility]

const albumCeilingNote =
  albumVisibility === 'private'
    ? "L'album est privé : ses photos le sont aussi. Changez la visibilité de l'album pour les ouvrir."
    : albumVisibility === 'followers'
      ? "L'album est réservé à vos abonnés : ses photos ne peuvent pas être publiques."
      : ''

// Un clic sur un choix l'enregistre aussitôt (pas de bouton Enregistrer) ; déjà la visibilité de
// toutes les photos : on referme simplement. En cas d'échec, le choix précédent revient.
const choose = async (visibility: PhotoVisibility) => {
  if (isSending.value || !isAllowed(visibility)) return
  if (current.size === 1 && current.has(visibility)) {
    close()
    return
  }
  const previous = selected.value
  selected.value = visibility
  isSending.value = true
  try {
    for (const [folder, group] of groupPhotosByFolder(props.photos, props.folder)) {
      await setPhotosVisibilityEndpoint(
        folder,
        group.map((p) => p.id),
        visibility
      )
    }
    props.onSaved(visibility)
    close()
  } catch (err) {
    selected.value = previous
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    isSending.value = false
  }
}
</script>

<style scoped>
/* BaseDialog ne met aucune marge autour de son contenu : marges et largeur portées ici */
.photo-visibility {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
  /* v-dialog garde 24px de chaque côté : sans ça la modale débordait à droite sur petit écran */
  width: min(480px, calc(100vw - 48px));
  padding: 24px 24px 22px;
}

.photo-visibility__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.photo-visibility__close {
  display: inline-flex;
  padding: 4px;
  border-radius: 50%;
  color: inherit;
  background: transparent;
  cursor: pointer;
}

.photo-visibility__hint,
.photo-visibility__note {
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.photo-visibility__note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.photo-visibility__note .v-icon {
  margin-top: 2px;
  flex-shrink: 0;
}

.photo-visibility__options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.photo-visibility__option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 8px;
  border-radius: var(--pm-radius-lg);
  border: 1.5px solid rgba(var(--v-border-color), 0.18);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-align: center;
  appearance: none;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

/* Choix sélectionné : couleur de sa visibilité (comme les chips : public vert, abonnés orange, privé rouge) */
.photo-visibility__option:disabled:not(.photo-visibility__option--active) {
  opacity: var(--pm-alpha-35);
  cursor: not-allowed;
}

.photo-visibility__option--active {
  border-color: rgb(var(--option-color));
  background: rgba(var(--option-color), 0.1);
}

.photo-visibility__icon {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.photo-visibility__option--active .photo-visibility__icon,
.photo-visibility__option--active .photo-visibility__label {
  color: rgb(var(--option-color));
}

.photo-visibility__label {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.photo-visibility__desc {
  font-size: var(--pm-text-2xs);
  line-height: 1.3;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* Mobile : version simple, les 3 choix en lignes (icône, puis libellé et description) */
@media (max-width: 600px) {
  .photo-visibility {
    padding: 16px 16px 14px;
  }

  .photo-visibility__options {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .photo-visibility__option {
    display: grid;
    grid-template-columns: 24px 1fr;
    column-gap: 12px;
    row-gap: 1px;
    align-items: center;
    padding: 10px 14px;
    text-align: left;
  }

  .photo-visibility__icon {
    grid-row: 1 / span 2;
  }
}
</style>
