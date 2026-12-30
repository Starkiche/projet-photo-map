<template>
  <v-dialog
    :model-value="modelValue"
    fullscreen
    :scrim="false"
    transition="fade-transition"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <!-- Clic sur le fond (hors photo/boutons) = fermeture -->
    <!-- Clic à côté de la photo = fermer ; au clavier, Échap. -->
    <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
    <div
      class="adresse-pic-viewer"
      @click.self="close"
      @touchstart.passive="handleTouchStart"
      @touchend.passive="handleTouchEnd"
    >
      <div class="viewer-topbar">
        <span v-if="pics.length > 1" class="viewer-counter">{{ currentIndex + 1 }} / {{ pics.length }}</span>
        <v-spacer />
        <PmIconBtn :icon="mdiClose" label="Fermer" size="lg" variant="frost" class="viewer-btn" @click="close" />
      </div>

      <PmIconBtn :icon="mdiChevronLeft" label="Photo précédente" size="lg" variant="frost" v-show="hasPrevious"
       
       
       
        class="viewer-btn nav-btn left"
       
        @click="previous" />
      <Transition :name="isNavigating ? slideDirection : ''" mode="out-in">
        <img
          :key="currentIndex"
          :src="pics[currentIndex]"
          :alt="`Photo ${currentIndex + 1} sur ${pics.length}`"
          class="adresse-pic-img"
          :class="{ 'adresse-pic-img--with-thumbs': pics.length > 1 }"
        />
      </Transition>
      <PmIconBtn :icon="mdiChevronRight" label="Photo suivante" size="lg" variant="frost" v-show="hasNext"
       
       
       
        class="viewer-btn nav-btn right"
       
        @click="next" />

      <div v-if="pics.length > 1" class="viewer-thumbs">
        <button
          v-for="(pic, i) in pics"
          :key="pic"
          type="button"
          class="pm-btn-reset viewer-thumb"
          :class="{ 'viewer-thumb--active': i === currentIndex }"
          :aria-label="`Afficher la photo ${i + 1}`"
          :aria-current="i === currentIndex || undefined"
          @click="goTo(i)"
        >
          <img :src="pic" alt="" class="viewer-thumb__img" />
        </button>
      </div>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiChevronLeft, mdiChevronRight, mdiClose } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ modelValue: boolean; pics: string[]; startIndex?: number }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const currentIndex = ref(props.startIndex ?? 0)
const slideDirection = ref<'slide-next' | 'slide-prev'>('slide-next')
const isNavigating = ref(false)

const hasPrevious = computed(() => currentIndex.value > 0)
const hasNext = computed(() => currentIndex.value < props.pics.length - 1)

const previous = () => {
  if (!hasPrevious.value) {
    return
  }
  isNavigating.value = true
  slideDirection.value = 'slide-prev'
  currentIndex.value--
}

const next = () => {
  if (!hasNext.value) {
    return
  }
  isNavigating.value = true
  slideDirection.value = 'slide-next'
  currentIndex.value++
}

const goTo = (index: number) => {
  if (index === currentIndex.value) {
    return
  }
  isNavigating.value = true
  slideDirection.value = index > currentIndex.value ? 'slide-next' : 'slide-prev'
  currentIndex.value = index
}

const close = () => {
  emit('update:modelValue', false)
}

const touchStartX = ref(0)

const handleTouchStart = (e: TouchEvent) => {
  touchStartX.value = e.touches[0]?.clientX ?? 0
}

const handleTouchEnd = (e: TouchEvent) => {
  const deltaX = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.value
  if (deltaX < -50) {
    next()
  } else if (deltaX > 50) {
    previous()
  }
}

const onKeydown = (e: KeyboardEvent) => {
  if (!props.modelValue) {
    return
  }
  if (e.key === 'ArrowRight') {
    next()
  }
  if (e.key === 'ArrowLeft') {
    previous()
  }
  if (e.key === 'Escape') {
    close()
  }
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      currentIndex.value = props.startIndex ?? 0
      isNavigating.value = false
    }
  }
)

watch(
  () => props.startIndex,
  (val) => {
    currentIndex.value = val ?? 0
  }
)

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.adresse-pic-viewer {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100vw;
  height: 100dvh;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-90));
}

.adresse-pic-img {
  max-width: calc(100vw - 160px);
  max-height: calc(100dvh - 120px);
  object-fit: contain;
  display: block;
  border-radius: var(--pm-radius-sm);
  box-shadow: var(--pm-shadow-lg);
  user-select: none;
}

/* Place réservée en bas pour la bande de vignettes */
.adresse-pic-img--with-thumbs {
  max-height: calc(100dvh - 200px);
  margin-bottom: 70px;
}

.viewer-topbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  padding: 16px 20px;
  z-index: 10;
}

.viewer-counter {
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  font-size: var(--pm-text-md);
  font-weight: 600;
  letter-spacing: 0.05em;
}

.viewer-btn {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)) !important;
  color: rgb(var(--v-theme-pmWhite)) !important;
  backdrop-filter: blur(6px);
  transition: background 0.15s ease;
}

.viewer-btn:hover {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-25)) !important;
}

.nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
}

.nav-btn.left {
  left: 24px;
}

.nav-btn.right {
  right: 24px;
}

.viewer-thumbs {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  max-width: calc(100vw - 40px);
  overflow-x: auto;
  padding: 4px;
  scrollbar-width: none;
}

.viewer-thumb {
  width: 64px;
  height: 48px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: var(--pm-radius-sm);
  cursor: pointer;
  opacity: var(--pm-alpha-50);
  outline: 2px solid transparent;
  transition:
    opacity 0.15s ease,
    outline-color 0.15s ease;
}

.viewer-thumb__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.viewer-thumb:hover,
.viewer-thumb:focus-visible {
  opacity: var(--pm-alpha-90);
}

.viewer-thumb--active {
  opacity: 1;
  outline-color: rgb(var(--v-theme-pmWhite));
}

@media (max-width: 1023px) {
  .adresse-pic-img {
    max-width: 100vw;
    border-radius: 0;
  }

  .nav-btn {
    display: none;
  }
}

.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.slide-next-enter-from {
  opacity: 0;
  transform: translateX(60px);
}

.slide-next-leave-to {
  opacity: 0;
  transform: translateX(-60px);
}

.slide-prev-enter-from {
  opacity: 0;
  transform: translateX(-60px);
}

.slide-prev-leave-to {
  opacity: 0;
  transform: translateX(60px);
}
</style>
