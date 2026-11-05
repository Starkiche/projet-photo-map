<template>
  <div
    ref="heroRef"
    class="hero-parallax"
    :class="{ 'hero-parallax--empty': !coverUrl, 'hero-parallax--tappable': isOwnProfile }"
    :style="coverUrl ? { backgroundImage: `url('${coverUrl}')` } : {}"
    @click="isOwnProfile && (mobileActionsVisible = !mobileActionsVisible)"
  >
    <!-- Son propre profil (mobile et PC) : aucun bouton au repos. Un premier appui / clic sur la photo
         l'assombrit et affiche les actions au centre ; un appui en dehors des boutons les masque. -->
    <transition name="hero-actions-fade">
      <div v-if="isOwnProfile && mobileActionsVisible" class="hero-cover-overlay">
        <!-- Icônes seules, sans libellé (demande explicite) : aria-label pour les lecteurs d'écran. -->
        <!-- Nouvelle couverture : depuis l'appareil, ou une photo de ses albums. -->
        <v-menu location="bottom">
          <template #activator="{ props: menuProps }">
            <button
              v-bind="menuProps"
              type="button"
              class="hero-cover-overlay__action"
              :aria-label="coverUrl ? 'Modifier la couverture' : 'Ajouter une couverture'"
              :disabled="isUploadingCover"
              @click.stop
            >
              <span class="hero-cover-overlay__circle">
                <v-progress-circular v-if="isUploadingCover" indeterminate size="22" width="2" color="white" />
                <v-icon v-else :icon="mdiCameraOutline" size="24" color="white" />
              </span>
            </button>
          </template>
            <v-list density="compact">
              <v-list-item :prepend-icon="mobile ? mdiCellphoneArrowDown : mdiLaptop" :title="mobile ? 'Depuis mon appareil' : 'Depuis mon ordinateur'" @click="onMobileEdit" />
              <v-list-item :prepend-icon="mdiImageMultipleOutline" title="Choisir dans mes albums" @click="onMobilePick" />
            </v-list>
        </v-menu>
        <button
          v-if="coverUrl"
          type="button"
          class="hero-cover-overlay__action"
          aria-label="Supprimer la couverture"
          :disabled="isUploadingCover"
          @click.stop="onMobileRemove"
        >
          <span class="hero-cover-overlay__circle hero-cover-overlay__circle--danger">
            <v-icon :icon="mdiDeleteOutline" size="24" color="white" />
          </span>
        </button>
      </div>
    </transition>

    <input ref="coverInputRef" type="file" accept="image/*" class="d-none" @change="onCoverSelected" />
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import { useProfileImageEditor } from '@/composables/users/useProfileImageEditor'
import { mdiCameraOutline, mdiCellphoneArrowDown, mdiLaptop, mdiDeleteOutline, mdiImageMultipleOutline } from '@mdi/js'
import { onBeforeUnmount, ref, watch } from 'vue'

// Même ratio que le redimensionnement serveur existant pour la couverture (1920x640, aligné sur
// celui déjà utilisé pour les couvertures d'albums) : le cadre du cropper correspond ainsi à la
// forme réellement conservée après upload.

defineProps<{ coverUrl?: string; isOwnProfile: boolean }>()

const emit = defineEmits<{
  (e: 'cover-updated', coverUrl: string | undefined): void
}>()

const { removeCover } = useProfileMedia()
// PC : « Depuis mon ordinateur » ; mobile : « Depuis mon appareil ».
const { mobile } = useDisplay()
const { isUploadingCover, cropAndSave, pickFromAlbums } = useProfileImageEditor()

// Mobile : actions de la couverture affichées seulement après un premier appui sur la photo.
const mobileActionsVisible = ref(false)

// Appui en dehors de la couverture : les boutons se masquent.
const heroRef = ref<HTMLElement>()
const onPointerDownOutside = (event: PointerEvent) => {
  // Choix dans le menu « appareil / albums » (affiché à part) : pas un appui en dehors.
  if ((event.target as Element | null)?.closest?.('.v-overlay')) return
  if (!heroRef.value?.contains(event.target as Node)) mobileActionsVisible.value = false
}
watch(mobileActionsVisible, (visible) => {
  if (visible) document.addEventListener('pointerdown', onPointerDownOutside)
  else document.removeEventListener('pointerdown', onPointerDownOutside)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDownOutside))
const onMobileEdit = () => {
  mobileActionsVisible.value = false
  triggerCoverInput()
}
const onMobilePick = () => {
  mobileActionsVisible.value = false
  pickFromAlbums('cover')
}
const onMobileRemove = async () => {
  await onRemoveCover()
  mobileActionsVisible.value = false
}

const coverInputRef = ref<HTMLInputElement>()

const triggerCoverInput = () => coverInputRef.value?.click()

const onCoverSelected = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  ;(event.target as HTMLInputElement).value = ''
  if (!file) return
  // Recadrage puis enregistrement (la page suit via PROFILE_MEDIA_UPDATED).
  cropAndSave('cover', file)
}

const onRemoveCover = async () => {
  const result = await removeCover()
  if (result) emit('cover-updated', result.coverUrl)
}

defineExpose({ triggerCoverInput })
</script>

<style>
.hero-parallax {
  width: 100%;
  /* Le ratio doit être fixe et identique à celui du cropper (COVER_ASPECT_RATIO, 1920/640) :
     avec une hauteur en `vh`, le ratio réel de la boîte varie selon l'écran et `background-size:
     cover` recadre à nouveau l'image pour la faire correspondre — au-delà du cadre choisi à
     l'upload. Une hauteur dérivée de la largeur garantit que le cadre affiché == le cadre recadré,
     quel que soit l'écran (contrepartie : la bannière n'a plus une hauteur pilotée par le viewport).
     Pas de `background-attachment: fixed` non plus : ça recalculerait `cover` par rapport au
     viewport et ferait défiler l'image au scroll. */
  aspect-ratio: 3 / 1;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  position: relative;
  /* Dégradé bas subtil (au lieu de l'ancien voile uniforme) : juste assez de contraste pour que
     les boutons de couverture restent lisibles, sans assombrir toute la photo — le bas de la
     bannière est de toute façon recouvert par la carte profil qui chevauche l'avatar. */
  isolation: isolate;
}

.hero-parallax::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, transparent 55%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) 100%);
  pointer-events: none;
}

.hero-parallax--empty {
  background-color: rgb(var(--v-theme-pmGray));
}

@media (max-width: 600px) {
  .hero-parallax {
    aspect-ratio: 16 / 10;
  }
}

/* Son propre profil : la photo est cliquable (premier appui / clic = afficher les actions). */
.hero-parallax--tappable {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

/* Voile sombre sur toute la photo, actions centrées. Au-dessus du dégradé (::after). */
.hero-cover-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 32px;
  /* La photo de profil chevauche le bas de la couverture (48px sur mobile, cf.
     .profile-header-avatar-wrapper) : actions centrées dans la partie réellement visible. */
  padding-bottom: 40px;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

/* Ce <style> n'est pas scopé et le navigateur donne par défaut un fond gris et une bordure aux
   <button> : remis à zéro, seul le rond (.hero-cover-overlay__circle) doit être visible. */
.hero-cover-overlay__action {
  display: flex;
  padding: 0;
  border: none;
  background: none;
  outline: none;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
}

.hero-cover-overlay__circle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 1.5px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  transition: transform 0.15s ease;
}

.hero-cover-overlay__action:active .hero-cover-overlay__circle {
  transform: scale(0.92);
}

.hero-cover-overlay__circle--danger {
  border-color: rgba(var(--v-theme-error), var(--pm-alpha-75));
  background: rgba(var(--v-theme-error), var(--pm-alpha-35));
}

.hero-actions-fade-enter-active,
.hero-actions-fade-leave-active {
  transition: opacity 0.2s ease;
}

.hero-actions-fade-enter-from,
.hero-actions-fade-leave-to {
  opacity: 0;
}
</style>
