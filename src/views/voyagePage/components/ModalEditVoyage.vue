<template>
  <!-- Modifier l'album : en-tête reprenant la couverture (même esprit que la bannière du détail
       d'un album), formulaire en sections qui défile, boutons fixés en bas. Plein écran sur mobile. -->
  <BaseDialog :fullscreen="mobile" card-class="edit-album-card">
    <template #dialog-text>
      <div class="edit-album" :class="{ 'edit-album--mobile': mobile }">
        <header class="edit-album__hero" :style="coverStyle">
          <div class="edit-album__hero-shade" />
          <button type="button" class="edit-album__close" aria-label="Fermer" @click="close()">
            <v-icon :icon="mdiClose" size="20" color="pmWhite" />
          </button>
          <div class="edit-album__hero-text">
            <span class="edit-album__eyebrow">Modifier l'album</span>
            <span class="edit-album__title">{{ form.title || voyage.title }}</span>
          </div>
        </header>

        <div class="edit-album__body">
          <v-form>
            <VoyageFormFields ref="formFieldsRef" v-model="form" :disable-private="!!voyage.isShared || !!hasInvites">
              <!-- Album public → privé / abonnés : ses photos "à la une" quittent la vitrine (côté
                   serveur, non réversible automatiquement) — prévenu avant d'enregistrer. -->
              <div v-if="losesFeatured" class="edit-album__featured-warning">
                <v-icon :icon="mdiStarOffOutline" size="18" class="flex-shrink-0" />
                <span>
                  {{ featuredCount > 1 ? `${featuredCount} photos de cet album sont` : 'Une photo de cet album est' }}
                  dans votre vitrine : {{ featuredCount > 1 ? 'elles en seront retirées' : 'elle en sera retirée' }}.
                  Repasser l'album en public ne {{ featuredCount > 1 ? 'les' : 'la' }} y remettra pas.
                </span>
              </div>
              <!-- L'album contraint la visibilité de ses photos (cf. backend lib/photoVisibility.ts) :
                   en le fermant, ses photos s'alignent ; en l'ouvrant, on demande s'il faut les ouvrir aussi. -->
              <div v-if="closingNote" class="edit-album__visibility-note">
                <v-icon :icon="mdiInformationOutline" size="18" class="flex-shrink-0" />
                <span>{{ closingNote }}</span>
              </div>
              <div
                v-if="needsOpenChoice"
                class="edit-album__open-photos"
                :class="{ 'edit-album__open-photos--error': showOpenChoiceError }"
              >
                <span class="edit-album__open-photos-text">
                  {{
                    photosToOpenCount > 1
                      ? `${photosToOpenCount} photos de cet album sont`
                      : 'Une photo de cet album est'
                  }}
                  {{ previousCeiling === 'private' ? 'privée' : 'réservée aux abonnés'
                  }}{{ photosToOpenCount > 1 ? 's' : '' }}. {{ photosToOpenCount > 1 ? 'Les' : 'La' }} rendre
                  {{ openTargetLabel }}{{ photosToOpenCount > 1 ? 's' : '' }} aussi ?
                </span>
                <div class="edit-album__open-photos-choices">
                  <button
                    type="button"
                    class="edit-album__open-photos-btn"
                    :class="{ 'edit-album__open-photos-btn--active': openPhotos === true }"
                    @click="chooseOpenPhotos(true)"
                  >
                    Oui, {{ photosToOpenCount > 1 ? 'les' : 'la' }} rendre {{ openTargetLabel
                    }}{{ photosToOpenCount > 1 ? 's' : '' }}
                  </button>
                  <button
                    type="button"
                    class="edit-album__open-photos-btn"
                    :class="{ 'edit-album__open-photos-btn--active': openPhotos === false }"
                    @click="chooseOpenPhotos(false)"
                  >
                    Non, garder leur visibilité
                  </button>
                </div>
                <span v-if="showOpenChoiceError" class="edit-album__open-photos-error"
                  >Choisissez une option pour enregistrer.</span
                >
              </div>
              <!-- Interactions des visiteurs sur l'album et toutes ses photos. Désactiver masque les
                   likes / commentaires partout (conservés : ils réapparaissent si on réactive). -->
              <section class="album-form-section">
                <header class="album-form-section__header">
                  <span class="album-form-section__icon"><v-icon :icon="mdiHeartOutline" size="18" /></span>
                  <span class="album-form-section__title">Interactions</span>
                </header>
                <label class="edit-album__switch-row">
                  <span class="edit-album__switch-text">
                    <span class="edit-album__switch-label">Autoriser les likes</span>
                    <span class="edit-album__switch-hint">Sur l'album et ses photos</span>
                  </span>
                  <v-switch
                    v-model="likesEnabled"
                    color="primary"
                    density="compact"
                    hide-details
                    inset
                    class="edit-album__switch"
                  />
                </label>
                <label class="edit-album__switch-row">
                  <span class="edit-album__switch-text">
                    <span class="edit-album__switch-label">Autoriser les commentaires</span>
                    <span class="edit-album__switch-hint">Les commentaires existants sont masqués, pas supprimés</span>
                  </span>
                  <v-switch
                    v-model="commentsEnabled"
                    color="primary"
                    density="compact"
                    hide-details
                    inset
                    class="edit-album__switch"
                  />
                </label>
              </section>
            </VoyageFormFields>
          </v-form>
        </div>

        <footer class="edit-album__footer">
          <BaseBtnPrimary variant="text" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Enregistrer" :prepend-icon="mdiCheck" :loading="isLoading" @click="submit" />
        </footer>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import noPhotoImg from '@/assets/images/no-photo.png'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import VoyageFormFields from '@/views/voyagesPage/components/VoyageFormFields.vue'
import { useModifyVoyage } from '@/composables/voyages/useModifyVoyage'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiCheck, mdiClose, mdiHeartOutline, mdiInformationOutline, mdiStarOffOutline } from '@mdi/js'
import type { IPhoto } from '@/interfaces/IPhoto'
import { loadPhotosFromFolder } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import { invalidateInteractionSettings } from '@/composables/social/useInteractionSettings'
import { computed, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'

// `photos` : photos de l'album si l'appelant les a déjà (page de l'album) ; sinon relues ici pour
// savoir combien sont "à la une" (carte d'album de la liste).
// `hasInvites` : invitations en attente (album pas encore partagé) — « Privé » indisponible aussi.
const props = defineProps<{
  voyage: IVoyage
  photos?: IPhoto[]
  hasInvites?: boolean
  onModified?: (voyage: IVoyage) => void
}>()

const { modifyVoyage, isLoading } = useModifyVoyage()
const { close } = useModalStore()
const { mobile } = useDisplay()
const authStore = useAuthStore()

const wasPublic = (props.voyage.visibility ?? 'public') === 'public'
const albumPhotos = ref<IPhoto[]>(props.photos ?? [])
onMounted(async () => {
  if (props.photos) return
  albumPhotos.value = await loadPhotosFromFolder(props.voyage.folder).catch(() => [])
})
const featuredCount = computed(() => albumPhotos.value.filter((p) => p.isDisplayedOnHomePage).length)
const losesFeatured = computed(() => wasPublic && form.value.visibility !== 'public' && featuredCount.value > 0)

const form = ref<IVoyage>({
  ...props.voyage,
  locations: [...props.voyage.locations],
  tags: [...(props.voyage.tags ?? [])],
  visibility: props.voyage.visibility ?? 'public'
})

// ─── L'album contraint la visibilité de ses photos (même règle que le serveur) ──────────────
type Ceiling = 'public' | 'followers' | 'private'
const RANK: Record<Ceiling, number> = { public: 0, followers: 1, private: 2 }
const ceilingOf = (visibility: string | undefined): Ceiling =>
  visibility === 'followers' ? 'followers' : visibility === 'private' || visibility === 'friends' ? 'private' : 'public'
const previousCeiling = ceilingOf(props.voyage.visibility ?? 'public')
const nextCeiling = computed(() => ceilingOf(form.value.visibility))

// Album fermé : ce qui arrive à ses photos (automatique)
const closingNote = computed(() => {
  if (props.voyage.isShared || RANK[nextCeiling.value] <= RANK[previousCeiling] || !albumPhotos.value.length) return ''
  return nextCeiling.value === 'private'
    ? "Toutes les photos de l'album passeront en privé."
    : "Les photos publiques de l'album passeront en abonnés (les privées restent privées)."
})

// Album ouvert : ses photos qui avaient l'ancienne visibilité de l'album peuvent s'ouvrir aussi (au choix)
const isOpening = computed(() => RANK[nextCeiling.value] < RANK[previousCeiling])
const photosToOpenCount = computed(
  () => albumPhotos.value.filter((p) => ceilingOf(p.visibility ?? 'public') === previousCeiling).length
)
// Album partagé : ses photos sont toujours publiques, rien à demander
const needsOpenChoice = computed(() => !props.voyage.isShared && isOpening.value && photosToOpenCount.value > 0)
const openTargetLabel = computed(() => (nextCeiling.value === 'public' ? 'publique' : 'visible par vos abonnés'))
const openPhotos = ref<boolean | null>(null)
const showOpenChoiceError = ref(false)
const chooseOpenPhotos = (value: boolean) => {
  openPhotos.value = value
  showOpenChoiceError.value = false
}
watch(nextCeiling, () => {
  openPhotos.value = null
  showOpenChoiceError.value = false
})

const formFieldsRef = ref<InstanceType<typeof VoyageFormFields>>()

const coverStyle = computed(() => {
  const picture = props.voyage.picture && props.voyage.picture !== 'Photo' ? props.voyage.picture : noPhotoImg
  return { backgroundImage: `url('${picture}')` }
})

const likesEnabled = computed({
  get: () => !form.value.likesDisabled,
  set: (enabled: boolean) => (form.value.likesDisabled = !enabled)
})
const commentsEnabled = computed({
  get: () => !form.value.commentsDisabled,
  set: (enabled: boolean) => (form.value.commentsDisabled = !enabled)
})

const submit = async () => {
  if (!formFieldsRef.value?.validate()) return
  // Album ouvert avec des photos concernées : la question doit avoir une réponse
  if (needsOpenChoice.value && openPhotos.value === null) {
    showOpenChoiceError.value = true
    return
  }
  const removedFromVitrine = losesFeatured.value ? featuredCount.value : 0
  const payload: IVoyage & { openPhotos?: boolean } = { ...form.value, openPhotos: openPhotos.value === true }
  const updated = await modifyVoyage(payload)
  // Places libérées dans la vitrine (même règle que le serveur, cf. modifyVoyageInDataVoyages).
  if (removedFromVitrine) authStore.adjustFeaturedPhotoCount(-removedFromVitrine)
  // Les boutons like / commentaires de l'album et de ses photos relisent leurs réglages.
  invalidateInteractionSettings()
  props.onModified?.(updated)
  close()
}
</script>

<style scoped>
.edit-album__visibility-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  font-size: var(--pm-text-sm);
}

.edit-album__open-photos {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: var(--pm-radius-md);
  border: 1.5px solid rgba(var(--v-theme-primary), var(--pm-alpha-35));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  font-size: var(--pm-text-md);
}

.edit-album__open-photos--error {
  border-color: rgb(var(--v-theme-error));
}

.edit-album__open-photos-choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.edit-album__open-photos-btn {
  padding: 8px 14px;
  border-radius: var(--pm-radius-pill);
  border: 1.5px solid rgba(var(--v-border-color), 0.25);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 600;
  cursor: pointer;
}

.edit-album__open-photos-btn--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.edit-album__open-photos-error {
  color: rgb(var(--v-theme-error));
  font-size: var(--pm-text-xs);
}

.edit-album__featured-warning {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: -4px 0 20px;
  padding: 12px 14px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-warning), var(--pm-alpha-12));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  line-height: 1.45;
}

.edit-album {
  display: flex;
  flex-direction: column;
  width: 640px;
  max-width: 100%;
  max-height: 90vh;
}

.edit-album--mobile {
  width: 100%;
  height: 100dvh;
  max-height: none;
}

/* --- En-tête : couverture de l'album ------------------------------------------------------ */
.edit-album__hero {
  position: relative;
  flex-shrink: 0;
  height: 132px;
  background-size: cover;
  background-position: center;
}

.edit-album--mobile .edit-album__hero {
  height: 120px;
}

.edit-album__hero-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)));
}

.edit-album__close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-50));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  appearance: none;
  cursor: pointer;
}

.edit-album__hero-text {
  position: absolute;
  left: 20px;
  right: 64px;
  bottom: 14px;
  display: flex;
  flex-direction: column;
  color: rgb(var(--v-theme-pmWhite));
}

.edit-album__eyebrow {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  opacity: var(--pm-alpha-90);
}

.edit-album__title {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* --- Formulaire ------------------------------------------------------------------------- */
.edit-album__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 20px;
}

.edit-album--mobile .edit-album__body {
  padding: 14px 14px;
}

.edit-album__switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
  cursor: pointer;
}

/* Le texte prend toute la place restante ; l'interrupteur garde sa largeur et reste collé à droite :
   les deux interrupteurs sont alignés quelle que soit la longueur du texte (auparavant, celui à
   côté du texte le plus long se rétrécissait et se décalait). */
.edit-album__switch-text {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.edit-album__switch {
  flex: 0 0 auto;
  margin-left: auto;
}

.edit-album__switch :deep(.v-selection-control) {
  justify-content: flex-end;
}

.edit-album__switch-label {
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.edit-album__switch-hint {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* --- Boutons fixés en bas ------------------------------------------------------------------ */
.edit-album__footer {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
  background: rgb(var(--v-theme-surface));
}
</style>

<style>
/* Carte de la modale (hors portée scoped : posée par BaseDialog) : coins arrondis sur ordinateur,
   aucun sur mobile (plein écran). */
.edit-album-card {
  border-radius: var(--pm-radius-xl) !important;
}

.v-dialog--fullscreen .edit-album-card {
  border-radius: 0 !important;
}
</style>
