<template>
  <div
    ref="heroRef"
    class="hero-parallax"
    :class="{ 'hero-parallax--empty': !coverUrl, 'hero-parallax--tappable': isOwnProfile, 'hero-parallax--legacy-wide': isLegacyWideCover }"
    :style="coverUrl ? { backgroundImage: `url('${coverUrl}')` } : {}"
    v-bind="coverToggleAttrs"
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

    <input aria-label="Choisir une photo de couverture" ref="coverInputRef" type="file" accept="image/*" class="d-none" @change="onCoverSelected" />
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import { useProfileImageEditor } from '@/composables/users/useProfileImageEditor'
import { mdiCameraOutline, mdiCellphoneArrowDown, mdiLaptop, mdiDeleteOutline, mdiImageMultipleOutline } from '@mdi/js'
import { computed, onBeforeUnmount, ref, watch } from 'vue'

// Couverture recadrée en 16:10 (COVER_ASPECT_RATIO) : affichée entière sur mobile, bande centrale
// 2,4:1 au-delà. Les couvertures enregistrées avant ce changement sont en 3:1 : on les
// garde en 3:1 partout (sur mobile : bandeau plus bas) plutôt que de leur couper les côtés.

const props = defineProps<{ coverUrl?: string; isOwnProfile: boolean }>()

const emit = defineEmits<{
  (e: 'cover-updated', coverUrl: string | undefined): void
}>()

const { removeCover } = useProfileMedia()
// PC : « Depuis mon ordinateur » ; mobile : « Depuis mon appareil ».
const { mobile } = useDisplay()
const { isUploadingCover, cropAndSave, pickFromAlbums } = useProfileImageEditor()

// Ancienne couverture (nettement plus large que 16:10) : repérée à la taille réelle de l'image.
const isLegacyWideCover = ref(false)
watch(
  () => props.coverUrl,
  (url) => {
    isLegacyWideCover.value = false
    if (!url) return
    const img = new Image()
    img.onload = () => {
      if (props.coverUrl === url && img.naturalHeight) isLegacyWideCover.value = img.naturalWidth / img.naturalHeight > 2.2
    }
    img.src = url
  },
  { immediate: true }
)

// Mobile : actions de la couverture affichées seulement après un premier appui sur la photo.
const mobileActionsVisible = ref(false)

// Son propre profil : la couverture est un bouton (clic, Entrée ou Espace) qui affiche / masque ses
// actions. Chez un autre, aucun attribut : simple image.
const toggleActions = () => (mobileActionsVisible.value = !mobileActionsVisible.value)
const coverToggleAttrs = computed(() =>
  props.isOwnProfile
    ? {
        role: 'button',
        tabindex: 0,
        'aria-label': 'Modifier la photo de couverture',
        'aria-expanded': mobileActionsVisible.value,
        onClick: toggleActions,
        onKeydown: (e: KeyboardEvent) => {
          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
          e.preventDefault()
          toggleActions()
        }
      }
    : {}
)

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
  /* Ratio fixe, lié à celui du cropper : l'image est recadrée en 16:10 (COVER_ASPECT_RATIO), affichée
     entière sur mobile et réduite à sa bande centrale 2,4:1 au-delà — bande dessinée dans le cropper,
     donc ce qui est coupé est connu à l'upload. Une hauteur en `vh` ferait varier le ratio selon
     l'écran et `cover` recouperait l'image au-delà de ce cadre.
     Pas de `background-attachment: fixed` non plus : ça recalculerait `cover` par rapport au
     viewport et ferait défiler l'image au scroll. */
  aspect-ratio: 12 / 5;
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

@media (max-width: 559px) {
  .hero-parallax {
    aspect-ratio: 16 / 10;
  }
}

/* Ancienne couverture (recadrée en 3:1) : affichée en 3:1 partout, rien de coupé. */
.hero-parallax.hero-parallax--legacy-wide {
  aspect-ratio: 3 / 1;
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
