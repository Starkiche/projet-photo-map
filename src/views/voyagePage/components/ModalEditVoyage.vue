<template>
  <!-- Modifier l'album : en-tête reprenant la couverture (même esprit que la bannière du détail
       d'un album), formulaire en sections qui défile, boutons fixés en bas. Plein écran sur mobile. -->
  <BaseDialog :fullscreen="mobile" card-class="edit-album-card">
    <template #dialog-text>
      <div class="edit-album" :class="{ 'edit-album--mobile': mobile }">
        <header class="edit-album__hero" :style="coverStyle">
          <div class="edit-album__hero-shade" />
          <button type="button" class="edit-album__close" aria-label="Fermer" @click="close()">
            <v-icon :icon="mdiClose" size="20" color="#fff" />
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
                  <v-switch v-model="likesEnabled" color="primary" density="compact" hide-details inset class="edit-album__switch" />
                </label>
                <label class="edit-album__switch-row">
                  <span class="edit-album__switch-text">
                    <span class="edit-album__switch-label">Autoriser les commentaires</span>
                    <span class="edit-album__switch-hint">Les commentaires existants sont masqués, pas supprimés</span>
                  </span>
                  <v-switch v-model="commentsEnabled" color="primary" density="compact" hide-details inset class="edit-album__switch" />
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
import { mdiCheck, mdiClose, mdiHeartOutline, mdiStarOffOutline } from '@mdi/js'
import type { IPhoto } from '@/interfaces/IPhoto'
import { loadPhotosFromFolder } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import { invalidateInteractionSettings } from '@/composables/social/useInteractionSettings'
import { computed, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

// `photos` : photos de l'album si l'appelant les a déjà (page de l'album) ; sinon relues ici pour
// savoir combien sont "à la une" (carte d'album de la liste).
// `hasInvites` : invitations en attente (album pas encore partagé) — « Privé » indisponible aussi.
const props = defineProps<{ voyage: IVoyage; photos?: IPhoto[]; hasInvites?: boolean; onModified?: (voyage: IVoyage) => void }>()

const { modifyVoyage, isLoading } = useModifyVoyage()
const { close } = useModalStore()
const { mobile } = useDisplay()
const authStore = useAuthStore()

const wasPublic = (props.voyage.visibility ?? 'public') === 'public'
const albumPhotos = ref<IPhoto[]>(props.photos ?? [])
onMounted(async () => {
  if (props.photos || !wasPublic) return
  albumPhotos.value = await loadPhotosFromFolder(props.voyage.folder).catch(() => [])
})
const featuredCount = computed(() => albumPhotos.value.filter((p) => p.isDisplayedOnHomePage).length)
const losesFeatured = computed(() => wasPublic && form.value.visibility !== 'public' && featuredCount.value > 0)

const formFieldsRef = ref<InstanceType<typeof VoyageFormFields>>()

const form = ref<IVoyage>({
  ...props.voyage,
  locations: [...props.voyage.locations],
  tags: [...(props.voyage.tags ?? [])],
  visibility: props.voyage.visibility ?? 'public'
})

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
  const removedFromVitrine = losesFeatured.value ? featuredCount.value : 0
  const updated = await modifyVoyage(form.value)
  // Places libérées dans la vitrine (même règle que le serveur, cf. modifyVoyageInDataVoyages).
  if (removedFromVitrine) authStore.adjustFeaturedPhotoCount(-removedFromVitrine)
  // Les boutons like / commentaires de l'album et de ses photos relisent leurs réglages.
  invalidateInteractionSettings()
  props.onModified?.(updated)
  close()
}
</script>

<style scoped>
.edit-album__featured-warning {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: -4px 0 20px;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(var(--v-theme-warning), 0.14);
  font-size: 0.8125rem;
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
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.25), rgba(0, 0, 0, 0.7));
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
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(20, 20, 20, 0.45);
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
  color: #fff;
}

.edit-album__eyebrow {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  opacity: 0.85;
}

.edit-album__title {
  font-size: 1.35rem;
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
  font-size: 0.9rem;
  font-weight: 600;
}

.edit-album__switch-hint {
  font-size: 0.75rem;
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
  border-radius: 20px !important;
}

.v-dialog--fullscreen .edit-album-card {
  border-radius: 0 !important;
}
</style>
